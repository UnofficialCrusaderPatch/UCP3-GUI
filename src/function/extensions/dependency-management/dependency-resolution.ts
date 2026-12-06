/* eslint-disable import/no-extraneous-dependencies */
// eslint-disable-next-line max-classes-per-file
import {
  Dependency,
  Edge,
  Node,
  Package,
  Repository,
  ResolutionStrategy,
  Tree,
} from 'lean-resolution';
import { rcompare } from 'semver';

import { Extension } from '../../../config/ucp/common';
import { ConsoleLogger } from '../../../util/scripts/logging';

export function extensionToID(ext: Extension) {
  return `${ext.name}@${ext.version}`;
}

export class Solution {
  status: string;

  packages: Package[];

  messages: string[];

  constructor(status: 'OK' | 'ERROR', packages: Package[], messages: string[]) {
    this.status = status;
    this.packages = packages;
    this.messages = messages;
  }

  get message() {
    return this.messages.join('\n\n');
  }
}

export class ExtensionSolution {
  status: 'OK' | 'ERROR';

  extensions: Extension[] | undefined;

  messages: string[];

  constructor(
    status: 'OK' | 'ERROR',
    extensions: Extension[] | undefined,
    messages: string[],
  ) {
    this.status = status;
    this.extensions = extensions;
    this.messages = messages;
  }

  get message() {
    return this.messages.join('\n\n');
  }
}

type FailedInitialSolution = {
  status: 'error';
  messages: string[];
};

type SuccesfullInitialSolution = {
  status: 'ok';
};

export type InitialSolution = SuccesfullInitialSolution | FailedInitialSolution;

type Named = { packages: Package[]; versions: string };

/** Initial choice per name and range, with the versions of that name it was made among. */
const initialChoices = new Map<
  string,
  { versions: string | undefined; id: string | undefined }
>();

/**
 * The ID of the library's initial target for `spec` among `named`, kept across
 * trees: it only depends on the range and the versions of that name, in order.
 */
export function initialChoice(spec: Dependency, named: Named | undefined) {
  const key = `${spec.name} ${spec.versionRange.range}`;
  let choice = initialChoices.get(key);
  if (!choice || choice.versions !== named?.versions) {
    choice = {
      versions: named?.versions,
      id: spec.maxSatisfyingPackage(named?.packages ?? [])?.id,
    };
    initialChoices.set(key, choice);
  }
  return choice.id;
}

/** The library's message for an edge without a candidate. */
export function noCandidate(e: Edge) {
  return `No valid package found for dependency: ${e.spec.toString()} (required by ${e.from.id})`;
}

/**
 * lean-resolution's tree, with a dependency walk that records what it has
 * visited. The library's walk (Tree.allDependenciesForNode) never fills its
 * visited list, so it never ends on a dependency cycle and processes a node
 * once per path. Every solver step walks through this method: the first
 * solve, conflict retargeting and the brute-force search. The result is the
 * library's: free of duplicates, in the order nodes are first reached. A cycle
 * then reaches the library's topological sort, which reports it as an error.
 */
export class VisitingTree extends Tree {
  /**
   * Every node the last solve walked through, while it ran the simple solver
   * only; undefined once a solve needs the brute-force search. That solver only
   * reads the packages named by the dependencies of these nodes, so any tree
   * with the same packages under those names replays the same solve.
   */
  walked?: Set<Node>;

  fix(node: Node, strategy: ResolutionStrategy) {
    this.walked = strategy === 'simple' ? new Set() : undefined;
    return super.fix(node, strategy);
  }

  // Overrides the library's method, which its solvers call on the tree
  allDependenciesForNode(
    initialNode: Node,
    options?: { allowUnresolvedEdges: boolean },
  ) {
    const allowUnresolvedEdges = options?.allowUnresolvedEdges ?? false;
    const dependencies: Node[] = [initialNode];
    const reached = new Set<Node>(dependencies);
    // Breadth first, as the library walks
    for (let i = 0; i < dependencies.length; i += 1) {
      dependencies[i].out.forEach((e) => {
        const target = e.to;
        if (target === undefined) {
          if (!allowUnresolvedEdges) {
            throw Error(`Encountered unresolved edge: ${e.id}`);
          }
          return;
        }
        if (!reached.has(target)) {
          reached.add(target);
          dependencies.push(target);
        }
      });
    }
    dependencies.forEach((n) => this.walked?.add(n));
    return dependencies;
  }

  private packagesByName?: Map<string, Named>;

  /** The packages of `name` in tree order, except the IDs in `without`. */
  named(name: string, without?: Set<string>): Named | undefined {
    if (!this.packagesByName) {
      const byName = new Map<string, Named>();
      this.packages.forEach((p) => {
        const named = byName.get(p.name);
        if (named) {
          named.packages.push(p);
          named.versions += ` ${p.version.raw}`;
        } else byName.set(p.name, { packages: [p], versions: p.version.raw });
      });
      this.packagesByName = byName;
    }
    const named = this.packagesByName.get(name);
    if (!named || !without) return named;
    const packages = named.packages.filter((p) => !without.has(p.id));
    return packages.length
      ? { packages, versions: packages.map((p) => p.version.raw).join(' ') }
      : undefined;
  }

  private initialTargets = new WeakMap<Edge, Node | undefined>();

  /** The library's initial target for `e`, kept per edge. */
  initialTargetFor(e: Edge) {
    if (!this.initialTargets.has(e)) {
      const id = initialChoice(e.spec, this.named(e.spec.name));
      this.initialTargets.set(
        e,
        id === undefined ? undefined : this.nodeForID(id),
      );
    }
    return this.initialTargets.get(e);
  }

  /** The library's step, without rescanning every package for each edge. */
  setInitialTargetForEdge(e: Edge) {
    const n = this.initialTargetFor(e);
    if (n === undefined) {
      this.state = 'ERROR';
      this.errors.push(noCandidate(e));
      return;
    }
    this.setTargetForEdge(e, n);
  }
}

// eslint-disable-next-line import/prefer-default-export
export class DependencyTree {
  tree: Tree = new VisitingTree([]);

  frontendVersion: string;

  frameworkVersion: string;

  constructor(
    packages: Package[],
    frontendVersion?: string,
    frameworkVersion?: string,
  ) {
    this.frontendVersion = frontendVersion || '0.0.0';
    this.frameworkVersion = frameworkVersion || '3.0.0';

    this.tree = new VisitingTree([
      ...packages,
      new Package('frontend', this.frontendVersion),
      new Package('framework', this.frameworkVersion),
    ]);
  }

  copy() {
    const result = new DependencyTree(
      [...this.tree.packages],
      this.frontendVersion,
      this.frameworkVersion,
    );

    result.tree = new VisitingTree(this.tree.packages);

    return result;
  }

  get initialSolution() {
    if (this.tree.state === 'OK') {
      return {
        status: 'ok',
      } as InitialSolution;
    }

    return {
      status: 'error',
      messages: [...this.tree.errors],
    } as InitialSolution;
  }

  reset() {
    const repo: Repository = this.tree.packages.map(
      (e) =>
        new Package(
          e.name,
          e.version.raw,
          e.dependencies.map((d) => new Dependency(d.name, d.versionRange.raw)),
        ),
    );

    repo.push(new Package('frontend', this.frontendVersion));
    repo.push(new Package('framework', this.frameworkVersion));

    this.tree = new VisitingTree(repo);
  }

  tryResolveAllDependencies() {
    try {
      this.tree.reset();
      this.tree.errors.splice(0, this.tree.errors.length);

      this.tree.setInitialTargetForAllEdges();

      if (this.tree.state === 'OK') {
        return {
          status: 'ok',
        } as InitialSolution;
      }

      return {
        status: 'error',
        messages: [...this.tree.errors],
      } as InitialSolution;
    } catch (err: any) {
      return {
        status: 'error',
        messages: [err.toString(), ...this.tree.errors],
      } as InitialSolution;
    }
  }

  dependenciesFor(id: string, strategies?: ResolutionStrategy[]): Solution {
    const node = this.tree.nodeForID(id);

    this.tree.reset();
    this.tree.errors.splice(0, this.tree.errors.length);
    this.tree.setInitialTargetForAllEdges();

    try {
      const s = this.tree
        .solve([node.spec], strategies)
        .filter((e) => e.spec.name !== 'frontend')
        .filter((e) => e.spec.name !== 'framework')
        .map((n) => n.spec);

      return new Solution('OK', s, []);
    } catch (e) {
      return new Solution('ERROR', [], [`${e}`]);
    }
  }

  dependenciesForMultiple(ids: string[]): Solution {
    this.tree.reset();
    this.tree.errors.splice(0, this.tree.errors.length);

    const nodes = ids.map((id) => this.tree.nodeForID(id));

    try {
      const s = this.tree
        .solve(nodes.map((n) => n.spec))
        .filter((e) => e.spec.name !== 'frontend')
        .filter((e) => e.spec.name !== 'framework')
        .map((n) => n.spec);

      return new Solution('OK', s, []);
    } catch (e) {
      return new Solution('ERROR', [], [`${e}`]);
    }
  }

  directDependenciesFor(id: string) {
    const node = this.tree.nodeForID(id);

    const und = node.edgesOut.filter((e) => e.to === undefined);
    if (und.length > 0) {
      ConsoleLogger.error(
        `directDependenciesFor(${id}): undefined edges for: `,
        id,
        node,
        und,
      );
    }

    return node.edgesOut
      .filter((e) => e.to !== undefined) // TODO: fixme: Should we report an error here?
      .map((e) => e.to!)
      .filter((e) => e.spec.name !== 'frontend')
      .filter((e) => e.spec.name !== 'framework')
      .map((n) => n.spec);
  }

  reverseDependenciesFor(id: string) {
    const node = this.tree.nodeForID(id);

    return node.edgesIn
      .filter((e) => !e.from.id.startsWith('__user__'))
      .filter((e) => e.from.spec.name !== 'frontend')
      .filter((e) => e.from.spec.name !== 'framework')
      .map((e) => e.from.spec);
  }
}

export class ExtensionDependencyTree extends DependencyTree {
  extensions: Extension[];

  extensionsById: { [k: string]: Extension };

  constructor(
    extensions: Extension[],
    frontendVersion?: string,
    frameworkVersion?: string,
  ) {
    super(
      extensions.map(
        (e) =>
          new Package(
            e.name,
            e.version,
            Object.entries(e.definition.dependencies).map(
              ([ext, range]) => new Dependency(ext, range.raw),
            ),
          ),
      ),
      frontendVersion,
      frameworkVersion,
    );
    this.extensions = extensions;
    this.extensionsById = Object.fromEntries(
      extensions.map((e) => [extensionToID(e), e]),
    );
  }

  copy() {
    return new ExtensionDependencyTree(
      this.extensions,
      this.frontendVersion,
      this.frameworkVersion,
    );
  }

  reset() {
    const packages = this.extensions.map(
      (e) =>
        new Package(
          e.name,
          e.version,
          Object.entries(e.definition.dependencies).map(
            ([ext, range]) => new Dependency(ext, range.raw),
          ),
        ),
    );
    this.tree = new VisitingTree([
      ...packages,
      new Package('frontend', this.frontendVersion),
      new Package('framework', this.frameworkVersion),
    ]);
  }

  nodeForExtension(ext: Extension) {
    return this.tree.nodeForID(extensionToID(ext));
  }

  reverseExtensionDependenciesFor(ext: Extension) {
    if (ext === null || ext === undefined) {
      throw Error(`extension is null`);
    }
    return this.reverseDependenciesFor(`${ext.name}@${ext.version}`).map(
      (p) => this.extensionsById[p.id],
    );
  }

  directExtensionDependenciesFor(ext: Extension) {
    return this.directDependenciesFor(`${ext.name}@${ext.version}`).map(
      (p) => this.extensionsById[p.id],
    );
  }

  #convertSolution(s: Solution) {
    if (s.status === 'OK') {
      return new ExtensionSolution(
        s.status,
        s.packages.map((p) => this.extensionsById[p.id]),
        s.messages,
      );
    }
    return new ExtensionSolution('ERROR', undefined, s.messages);
  }

  extensionDependenciesFor(
    ext: Extension,
    strategies?: ResolutionStrategy[],
  ): ExtensionSolution {
    return this.#convertSolution(
      this.dependenciesFor(`${ext.name}@${ext.version}`, strategies),
    );
  }

  extensionDependenciesForExtensions(
    extensions: Extension[],
  ): ExtensionSolution {
    return this.#convertSolution(
      this.dependenciesForMultiple(
        extensions.map((ext) => `${ext.name}@${ext.version}`),
      ),
    );
  }

  allExtensionVersionsForName(name: string) {
    return this.extensions
      .filter((e) => e.name === name)
      .map((e) => e.version)
      .sort(rcompare);
  }
}
