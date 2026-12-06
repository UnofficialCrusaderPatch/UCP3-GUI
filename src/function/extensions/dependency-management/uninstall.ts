import { Node } from 'lean-resolution';
import { ExtensionsState } from '../extensions-state';
import { ExtensionDependencyTree, VisitingTree } from './dependency-resolution';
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

type ListFacts = {
  tree: ExtensionDependencyTree;
  /** Every edge has a candidate. */
  resolves: boolean;
  /** Per package: whether it solves, and the nodes its solve walked through when known. */
  solved: Map<string, { solvable: boolean; walked?: Set<Node> }>;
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
    facts = {
      tree,
      resolves: tree.tryResolveAllDependencies().status === 'ok',
      solved: new Map(),
    };
    byVersions.set(versions, facts);
  }
  return facts;
}

function solvedIn(ext: Extension, facts: ListFacts) {
  const id = createExtensionID(ext);
  let solved = facts.solved.get(id);
  if (solved === undefined) {
    const solvable = facts.tree.extensionDependenciesFor(ext).status === 'OK';
    solved = { solvable, walked: (facts.tree.tree as VisitingTree).walked };
    facts.solved.set(id, solved);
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
 * Every edge of `packages` keeps a candidate once `removed` is gone. Exact when
 * the whole list resolves: only edges to a removed name can lose theirs.
 */
function keepsCandidates(
  packages: Extension[],
  removed: Set<string>,
  facts: ListFacts,
) {
  const node = (ext: Extension) =>
    facts.tree.nodeForExtension(ext) as Node | undefined;
  if (!facts.resolves || !packages.every(node)) return false;
  const names = new Set(
    packages
      .filter((ext) => removed.has(createExtensionID(ext)))
      .map((ext) => ext.name),
  );
  const kept = packages.filter((ext) => !removed.has(createExtensionID(ext)));
  const left = kept
    .filter((ext) => names.has(ext.name))
    .map((ext) => node(ext)!.spec);
  return kept.every((ext) =>
    node(ext)!.edgesOut.every(
      (e) =>
        !names.has(e.spec.name) ||
        e.spec.maxSatisfyingPackage(left) !== undefined,
    ),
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
  const affected = new Set(
    packages
      .filter((ext) => removed.has(createExtensionID(ext)))
      .map((ext) => ext.name),
  );
  if (affected.size === 0) return [];
  let size = 0;
  while (affected.size !== size) {
    size = affected.size;
    packages
      .filter(
        (ext) =>
          !affected.has(ext.name) &&
          Object.keys(ext.definition.dependencies).some((name) =>
            affected.has(name),
          ),
      )
      .forEach((ext) => affected.add(ext.name));
  }
  const remaining = packages.filter(
    (ext) => !removed.has(createExtensionID(ext)),
  );
  const candidates = remaining.filter((ext) => affected.has(ext.name));
  if (candidates.length === 0) return [];
  const before = factsFor(packages, state);
  const removedNodes = packages
    .filter((ext) => removed.has(createExtensionID(ext)))
    .map((ext) => before.tree.nodeForExtension(ext));
  let after: ExtensionDependencyTree | undefined;
  const broken: Extension[] = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const ext of candidates) {
    const { solvable, walked } = solvedIn(ext, before);
    // The same solve without packages it never walked through: unchanged.
    if (
      solvable &&
      !(walked && removedNodes.every((node) => node && !walked.has(node)))
    ) {
      after ??= treeForState(state)(remaining);
      if (after.extensionDependenciesFor(ext).status !== 'OK') broken.push(ext);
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
    lists.every(
      (packages) =>
        !packages.some((ext) =>
          Object.keys(ext.definition.dependencies).some((name) =>
            names.has(name),
          ),
        ) && factsFor(packages, state).resolves,
    )
  )
    return [];
  const treeFor = treeForState(state);
  const edgeErrors = lists.map((packages) => {
    if (keepsCandidates(packages, selected, factsFor(packages, state)))
      return [];
    const solution = treeFor(
      packages.filter((ext) => !selected.has(createExtensionID(ext))),
    ).tryResolveAllDependencies();
    return solution.status !== 'ok' ? solution.messages : [];
  });
  const edgeError = edgeErrors.find((messages) => messages.length);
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
