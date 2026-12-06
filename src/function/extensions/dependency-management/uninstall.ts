import { Edge } from 'lean-resolution';
import { ExtensionsState } from '../extensions-state';
import {
  ExtensionDependencyTree,
  initialChoice,
  noCandidate,
  VisitingTree,
} from './dependency-resolution';
import { createExtensionID } from '../../global/constants/extension-id';
import { ConfigFile, Extension } from '../../../config/ucp/common';
import { profileLoadOrderEntries } from '../../../config/ucp/config-files/load-order';

export type UninstallPlan = {
  selected: Extension[];
  dependents: Extension[];
  unused: Extension[];
  errors: string[];
};

type TreeFor = (extensions: Extension[]) => ExtensionDependencyTree;

const treeForState =
  (state: ExtensionsState): TreeFor =>
  (extensions) =>
    new ExtensionDependencyTree(
      extensions,
      state.tree.frontendVersion,
      state.tree.frameworkVersion,
    );

/** Whether a package solves, and the IDs of the nodes its solve walked through when known. */
type Solve = { solvable: boolean; walked?: Set<string> };

type Read = [name: string, packages: string | undefined];

/** What a solve reads of one name in a tree: its versions and their dependencies, in tree order. */
function readName(tree: VisitingTree, name: string, without?: Set<string>) {
  return tree
    .named(name, without)
    ?.packages.map(
      (p) =>
        `${p.version.raw}:${p.dependencies.map((d) => `${d.name} ${d.versionRange.raw}`).join(',')}`,
    )
    .join(' ');
}

/**
 * Simple-solver results per package ID, each with what it read of every name
 * in its tree; any tree that reads the same replays the same solve.
 */
const solves = new Map<string, { solve: Solve; read: Read[] }[]>();

/**
 * `ext` solved in `tree`, or an earlier solve of it that read the same.
 * With `simpleOnly`, undefined when the simple solver fails.
 */
function solveIn(
  ext: Extension,
  tree: () => ExtensionDependencyTree,
  readOf: (name: string) => string | undefined,
  simpleOnly = false,
): Solve | undefined {
  const id = createExtensionID(ext);
  const earlier = solves
    .get(id)
    ?.find((s) => s.read.every(([name, r]) => readOf(name) === r));
  if (earlier) return earlier.solve;
  const solved = tree();
  const solvable =
    solved.extensionDependenciesFor(ext, simpleOnly ? ['simple'] : undefined)
      .status === 'OK';
  const { walked } = solved.tree as VisitingTree;
  if (!solvable || !walked) return simpleOnly ? undefined : { solvable };
  const solve = { solvable, walked: new Set([...walked].map((n) => n.id)) };
  const names = new Set(
    [...walked].flatMap((n) => n.spec.dependencies.map((d) => d.name)),
  );
  const read: Read[] = [...names].map((name) => [name, readOf(name)]);
  solves.set(id, [{ solve, read }, ...(solves.get(id) ?? [])].slice(0, 64));
  return solve;
}

type ListFacts = {
  tree: ExtensionDependencyTree;
  /** Every edge has a candidate. */
  resolves: boolean;
  /** Every package has the node of its own ID. */
  exact: boolean;
  /** Per package ID: its solve in this list. */
  solved: Map<string, Solve>;
  /** Per name: what a solve reads of it in this list. */
  reads: Map<string, string | undefined>;
  /** Per name: the packages that depend on it. */
  dependents: Map<string, Extension[]>;
};

const listFacts = new WeakMap<Extension[], Map<string, ListFacts>>();

/** Solver results for a whole list, kept per list: lists are replaced, never edited. */
function factsFor(packages: Extension[], state: ExtensionsState) {
  const versions = `${state.tree.frontendVersion}/${state.tree.frameworkVersion}`;
  let byVersions = listFacts.get(packages);
  if (!byVersions) {
    byVersions = new Map();
    listFacts.set(packages, byVersions);
  }
  let facts = byVersions.get(versions);
  if (!facts) {
    const tree = treeForState(state)(packages);
    const dependents = new Map<string, Extension[]>();
    packages.forEach((ext) =>
      Object.keys(ext.definition.dependencies).forEach((name) =>
        dependents.set(name, [...(dependents.get(name) ?? []), ext]),
      ),
    );
    facts = {
      tree,
      resolves: tree.tryResolveAllDependencies().status === 'ok',
      exact: packages.every((ext) => tree.nodeForExtension(ext)),
      solved: new Map(),
      reads: new Map(),
      dependents,
    };
    byVersions.set(versions, facts);
  }
  return facts;
}

function readIn(facts: ListFacts, name: string) {
  if (!facts.reads.has(name))
    facts.reads.set(name, readName(facts.tree.tree as VisitingTree, name));
  return facts.reads.get(name);
}

function solvedIn(ext: Extension, facts: ListFacts, simpleOnly = false) {
  const id = createExtensionID(ext);
  let solved = facts.solved.get(id);
  if (solved === undefined) {
    solved = solveIn(
      ext,
      () => facts.tree,
      (name) => readIn(facts, name),
      simpleOnly,
    );
    if (solved) facts.solved.set(id, solved);
  }
  return solved;
}

/** Solver work that pauses after each package it checks. */
export type SolverSteps<T> = Generator<void, T>;

function complete<T>(steps: SolverSteps<T>) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * The edge errors `tryResolveAllDependencies` gives for `packages` without
 * `removed`. With every package at its own node they are read from the tree of
 * the whole list: only edges to a removed name can lose their candidate, so a
 * list that resolves needs only those of the removed names' dependents.
 */
function edgeErrorsWithout(
  packages: Extension[],
  removed: Set<string>,
  state: ExtensionsState,
) {
  const facts = factsFor(packages, state);
  if (!facts.exact) {
    const solution = treeForState(state)(
      packages.filter((ext) => !removed.has(createExtensionID(ext))),
    ).tryResolveAllDependencies();
    return solution.status !== 'ok' ? solution.messages : [];
  }
  const tree = facts.tree.tree as VisitingTree;
  const gone = packages.filter((ext) => removed.has(createExtensionID(ext)));
  const goneNodes = new Set(
    gone.map((ext) => facts.tree.nodeForExtension(ext)),
  );
  const goneIds = new Set([...goneNodes].map((n) => n.id));
  const names = new Set(gone.map((ext) => ext.name));
  const left = new Map<string, ReturnType<VisitingTree['named']>>();
  const candidate = (e: Edge) => {
    const target = tree.initialTargetFor(e);
    // The highest match stays the highest match among fewer packages
    if (!target || !goneNodes.has(target)) return target;
    if (!left.has(e.spec.name))
      left.set(e.spec.name, tree.named(e.spec.name, goneIds));
    return initialChoice(e.spec, left.get(e.spec.name));
  };
  if (
    facts.resolves &&
    [...names].every((name) =>
      (facts.dependents.get(name) ?? []).every(
        (ext) =>
          removed.has(createExtensionID(ext)) ||
          facts.tree
            .nodeForExtension(ext)
            .edgesOut.every(
              (e) => !names.has(e.spec.name) || candidate(e) !== undefined,
            ),
      ),
    )
  )
    return [];
  return tree.nodeObjects
    .filter((n) => !goneNodes.has(n))
    .flatMap((n) =>
      n.edgesOut.filter((e) => candidate(e) === undefined).map(noCandidate),
    );
}

/**
 * Packages that fully resolved among `packages` and no longer do once `removed` is
 * gone. Packages that were already unsolvable are never reported.
 */
function* newlyUnsolvable(
  packages: Extension[],
  removed: Set<string>,
  state: ExtensionsState,
): SolverSteps<Extension[]> {
  const gone = packages.filter((ext) => removed.has(createExtensionID(ext)));
  if (gone.length === 0) return [];
  const before = factsFor(packages, state);
  const names = new Set(gone.map((ext) => ext.name));
  // Names whose packages depend on a removed name, directly or through others
  const affected = new Set(names);
  const queue = [...names];
  while (queue.length)
    before.dependents.get(queue.pop()!)?.forEach((ext) => {
      if (!affected.has(ext.name)) {
        affected.add(ext.name);
        queue.push(ext.name);
      }
    });
  const remaining = packages.filter(
    (ext) => !removed.has(createExtensionID(ext)),
  );
  const candidates = remaining.filter((ext) => affected.has(ext.name));
  if (candidates.length === 0) return [];
  const removedIds = new Set(
    gone.map((ext) => before.tree.nodeForExtension(ext)?.id),
  );
  // Only the removed names read differently without the removed packages
  const readsAfter = new Map<string, string | undefined>();
  const readAfter = (name: string) => {
    if (!names.has(name)) return readIn(before, name);
    if (!readsAfter.has(name))
      readsAfter.set(
        name,
        readName(before.tree.tree as VisitingTree, name, removedIds),
      );
    return readsAfter.get(name);
  };
  let after: ExtensionDependencyTree | undefined;
  const afterTree = () => {
    after ??= treeForState(state)(remaining);
    return after;
  };
  const broken: Extension[] = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const ext of candidates) {
    const { solvable, walked } = solvedIn(ext, before)!;
    // The same solve without packages it never walked through: unchanged.
    if (
      solvable &&
      !(before.exact && walked && ![...walked].some((id) => removedIds.has(id)))
    ) {
      const still = before.exact
        ? solveIn(ext, afterTree, readAfter)!.solvable
        : afterTree().extensionDependenciesFor(ext).status === 'OK';
      if (!still) broken.push(ext);
    }
    yield;
  }
  return broken;
}

/** Installed packages, plus the active set with its pinned versions when an active package is removed. */
function inventories(state: ExtensionsState, removed: Set<string>) {
  return state.activeExtensions.some((ext) =>
    removed.has(createExtensionID(ext)),
  )
    ? [state.extensions, state.activeExtensions]
    : [state.extensions];
}

export function* uninstallErrorSteps(
  state: ExtensionsState,
  ids: string[],
): SolverSteps<string[]> {
  yield;
  const selected = new Set(ids);
  const lists = inventories(state, selected);
  const names = new Set(
    state.extensions
      .filter((ext) => selected.has(createExtensionID(ext)))
      .map((ext) => ext.name),
  );
  // Edges only target their own name: with no package depending on a removed name,
  // a list that resolves keeps every candidate and every solution.
  if (
    lists.every((packages) => {
      const facts = factsFor(packages, state);
      return (
        [...names].every((name) => !facts.dependents.has(name)) &&
        facts.resolves
      );
    })
  )
    return [];
  const edgeError = lists
    .map((packages) => edgeErrorsWithout(packages, selected, state))
    .find((messages) => messages.length);
  if (edgeError) return edgeError;
  // Every edge still has a candidate; a full solve can still fail (incompatible ranges).
  const broken = new Set<string>();
  // eslint-disable-next-line no-restricted-syntax
  for (const packages of lists)
    (yield* newlyUnsolvable(packages, selected, state)).forEach((ext) =>
      broken.add(createExtensionID(ext)),
    );
  return [...broken].map(
    (id) => `${id} would no longer resolve without ${[...selected].join(', ')}`,
  );
}

/**
 * Solves every installed package once with the simple solver, for later checks
 * on this and later install states. Packages it can't solve are left to them.
 */
export function* solveInstalledSteps(
  state: ExtensionsState,
): SolverSteps<void> {
  const facts = factsFor(state.extensions, state);
  // eslint-disable-next-line no-restricted-syntax
  for (const ext of state.extensions) {
    solvedIn(ext, facts, true);
    yield;
  }
}

export function uninstallErrors(state: ExtensionsState, ids: string[]) {
  return complete(uninstallErrorSteps(state, ids));
}

export function planUninstall(
  state: ExtensionsState,
  ids: string[],
  cleanUnused = false,
): UninstallPlan {
  const treeFor = treeForState(state);
  const selected = state.extensions.filter((ext) =>
    ids.includes(createExtensionID(ext)),
  );
  const plan: UninstallPlan = {
    selected,
    dependents: [],
    unused: [],
    errors: [],
  };
  if (selected.length !== new Set(ids).size) {
    plan.errors = ['content.uninstallation.changed'];
    return plan;
  }
  // Never turn an unrelated pre-existing resolution failure into a removal cascade.
  const initial = treeFor(state.extensions).tryResolveAllDependencies();
  const pinned = treeFor(state.activeExtensions).tryResolveAllDependencies();
  if (initial.status !== 'ok' || pinned.status !== 'ok') {
    // Removing the broken packages themselves may repair the graph.
    if (!uninstallErrors(state, ids).length) return plan;
    if (initial.status !== 'ok') plan.errors = initial.messages;
    else if (pinned.status === 'error') plan.errors = pinned.messages;
    return plan;
  }
  const removing = new Set(ids);
  let changed = true;
  while (changed) {
    const previousSize = removing.size;
    // Inactive packages may use another installed version; active ones keep their pinned providers.
    [state.extensions, state.activeExtensions].forEach((packages) => {
      complete(newlyUnsolvable(packages, removing, state)).forEach((ext) =>
        removing.add(createExtensionID(ext)),
      );
    });
    changed = removing.size !== previousSize;
  }
  plan.dependents = state.extensions.filter(
    (ext) =>
      removing.has(createExtensionID(ext)) &&
      !ids.includes(createExtensionID(ext)),
  );
  if (cleanUnused) {
    const candidates = new Set<string>();
    [state.extensions, state.activeExtensions].forEach((packages) => {
      const tree = treeFor(packages);
      packages
        .filter((ext) => removing.has(createExtensionID(ext)))
        .forEach((ext) => {
          tree
            .extensionDependenciesFor(ext)
            .extensions?.forEach((dependency) =>
              candidates.add(createExtensionID(dependency)),
            );
        });
    });
    const explicit = new Set(
      state.explicitlyActivatedExtensions.map(createExtensionID),
    );
    changed = true;
    while (changed) {
      const previousSize = removing.size;
      state.extensions.forEach((ext) => {
        const id = createExtensionID(ext);
        if (
          candidates.has(id) &&
          !removing.has(id) &&
          !explicit.has(id) &&
          uninstallErrors(state, [...removing, id]).length === 0
        ) {
          removing.add(id);
          plan.unused.push(ext);
        }
      });
      changed = removing.size !== previousSize;
    }
  }
  plan.errors = uninstallErrors(state, [...removing]);
  return plan;
}

/** `state` without the installed packages `ids`; throws when the active set no longer resolves. */
export function stateWithoutExtensions(
  state: ExtensionsState,
  ids: string[],
): ExtensionsState {
  const extensions = state.extensions.filter(
    (ext) => !ids.includes(createExtensionID(ext)),
  );
  const tree = treeForState(state)(extensions);
  const solution = tree.extensionDependenciesForExtensions(
    state.activeExtensions,
  );
  if (solution.status !== 'OK') throw Error(solution.message);
  return {
    ...state,
    extensions,
    installedExtensions: state.installedExtensions.filter(
      (ext) => !ids.includes(createExtensionID(ext)),
    ),
    tree,
  };
}

/**
 * Extension IDs a saved profile refers to, for deciding whether it must be saved
 * before `ids` are deleted. A profile without a full load order list (its
 * dependency closure isn't listed), with a sparse order that isn't a list, or
 * with an invalid entry counts as using all of `ids`.
 */
export function profileUsedExtensionIDs(config: ConfigFile, ids: string[]) {
  const full = config['config-full']?.['load-order'];
  const sparse = config['config-sparse']?.['load-order'];
  if (!Array.isArray(full) || (sparse !== undefined && !Array.isArray(sparse)))
    return new Set(ids);
  try {
    return new Set(
      profileLoadOrderEntries(config).map(
        ({ extension, version }) => `${extension}@${version}`,
      ),
    );
  } catch {
    return new Set(ids);
  }
}
