import { atom } from 'jotai';
import { gt, valid } from 'semver';
import { atomWithQuery } from 'jotai-tanstack-query';
import { atomFamily, loadable } from 'jotai/utils';
import { DEFAULT_CONTENT_STATE } from '../../../../function/content/state/content-state';
import { DEFAULT_CONTENT_INTERFACE_STATE } from '../../../../function/content/state/content-interface-state';
import { fetchStore } from '../../../../function/content/store/fetch';
import { EXTENSION_STATE_INTERFACE_ATOM } from '../../../../function/extensions/state/state';
import { ContentElement } from '../../../../function/content/types/content-element';
import { ContentInstallationStatus } from './downloads/download-progress';
import { UCP_VERSION_ATOM } from '../../../../function/ucp-files/ucp-version';
import { STORE_SHOW_ALL_EXTENSION_TYPES_ATOM } from '../../../../function/gui-settings/settings';
import { UI_FILTER_SETTING_ATOM } from '../buttons/filter-button';
import { ACTIVE_EXTENSIONS_ID_ATOM } from '../../../../function/extensions/state/focus';
import { createExtensionID } from '../../../../function/global/constants/extension-id';
import { CONFIGURATION_DISK_STATE_ATOM } from '../../../../function/extensions/state/disk';
import {
  DiscoveryFilter,
  EMPTY_DISCOVERY_FILTER,
} from '../../../../function/content/discovery/search';
import {
  planUninstall,
  solveInstalledSteps,
  uninstallErrorSteps,
} from '../../../../function/extensions/dependency-management/uninstall';
import { runBetweenFrames } from '../../../../util/scripts/util';
import { withAcceptedFamilies } from '../../../../function/extensions/dependency-management/families';

// eslint-disable-next-line import/prefer-default-export
export const CONTENT_STATE_ATOM = atom(DEFAULT_CONTENT_STATE);
export const CONTENT_INTERFACE_STATE_ATOM = atom(
  DEFAULT_CONTENT_INTERFACE_STATE,
);

export const LAST_CLICKED_CONTENT_ATOM = atom<ContentElement | undefined>();

export const CONTENT_FILTERS_ATOM = atom<DiscoveryFilter>(
  EMPTY_DISCOVERY_FILTER,
);

export const SINGLE_CONTENT_SELECTION_ATOM = atom((get) => {
  const { selected } = get(CONTENT_INTERFACE_STATE_ATOM);

  if (selected.length < 1) return get(LAST_CLICKED_CONTENT_ATOM);

  const d = selected.at(-1);

  return d!;
});

export const CONTENT_STORE_ATOM = atomWithQuery((get) => ({
  queryKey: [
    'store',
    get(UCP_VERSION_ATOM).version.getMajorMinorPatchAsString(),
  ] as [string, string],
  queryFn: fetchStore,
  retry: false,
  // staleTime: Infinity,
}));

// The inventory depends only on the store data and the installed list, so
// fetch status and activation changes keep the same CONTENT_ELEMENTS_ATOM value.
const storeDataAtom = atom((get) => get(CONTENT_STORE_ATOM).data);
const installedExtensionsAtom = atom(
  (get) => get(EXTENSION_STATE_INTERFACE_ATOM).extensions,
);

const storePackagesAtom = atom((get) => {
  const data = get(storeDataAtom);
  return data === undefined
    ? []
    : data.extensions.list.map(
        (ec) => ({ ...ec, online: true, installed: false }) as ContentElement,
      );
});

const spIDsAtom = atom((get) =>
  get(storePackagesAtom).map((ce) => createExtensionID(ce)),
);

export const CONTENT_ELEMENTS_ATOM = atom((get) => {
  const extensions = get(installedExtensionsAtom);

  const storePackages = get(storePackagesAtom);
  const spIDs = get(spIDsAtom);

  const extensionPackages = extensions.map((e) => {
    const deps = Object.fromEntries(
      Object.entries(e.definition.dependencies).map(([n, range]) => [
        n,
        range.raw,
      ]),
    );

    const matchingStorePackage =
      spIDs.indexOf(createExtensionID(e)) !== -1
        ? storePackages
            .filter(
              (ce) =>
                ce.definition.name === e.definition.name &&
                ce.definition.version === e.definition.version,
            )
            .at(0)!
        : undefined;

    const pack =
      matchingStorePackage !== undefined
        ? matchingStorePackage.contents.package
        : [];

    const isOnline = spIDs.indexOf(createExtensionID(e)) !== -1;

    const descriptions = [
      {
        language: 'default',
        content: e.description || '',
        method: 'inline',
      },
      ...(matchingStorePackage !== undefined
        ? matchingStorePackage.contents.description
        : []),
    ];

    const p = {
      definition: {
        ...e.definition,
        tags: e.definition.tags ?? matchingStorePackage?.definition.tags,
        // Installed declarations are authoritative; the Store's metadata never adds a
        // family to an installed version, and the combined list is checked again below.
        family: e.definition.declaredFamily ?? e.definition.family,
        dependencies: deps,
      },
      contents: {
        source: matchingStorePackage?.contents.source,
        package: pack,
        description: descriptions,
        'tag-locales': matchingStorePackage?.contents['tag-locales'],
      },
      online: isOnline,
      installed: true,
      extension: e,
    } as ContentElement;

    return p;
  });

  const epIDs = extensionPackages.map((ce) => createExtensionID(ce));

  // Store entries follow the same family ownership rules as installed ones.
  return withAcceptedFamilies<ContentElement>([
    // Filter out already installed elements
    ...storePackages.filter(
      (ce) => epIDs.indexOf(createExtensionID(ce)) === -1,
    ),
    ...extensionPackages,
  ]).items;
});

/** The newest Store version per installed name, when every installed version is older. */
export const CONTENT_UPDATES_ATOM = atom((get) => {
  const installed = get(installedExtensionsAtom);
  const updates = new Map<string, ContentElement>();
  get(CONTENT_ELEMENTS_ATOM).forEach((ce) => {
    const { name, version } = ce.definition;
    if (ce.installed || !valid(version)) return;
    const newest = updates.get(name);
    if (newest && !gt(version, newest.definition.version)) return;
    const named = installed.filter((ext) => ext.name === name);
    if (
      named.length &&
      named.every((ext) => valid(ext.version) && gt(version, ext.version))
    )
      updates.set(name, ce);
  });
  return updates;
});

// export const contentInstallationStatusAtoms: {
//   [id: string]: PrimitiveAtom<ContentInstallationStatus>;
// } = {};

export const contentInstallationStatusAtoms = atomFamily((id: string) =>
  atom<ContentInstallationStatus>({
    action: 'idle',
    name: id,
  }),
);

export const COMPLETED_CONTENT_ELEMENTS_ATOM = atom((get) =>
  get(CONTENT_ELEMENTS_ATOM)
    .map((ce) => createExtensionID(ce))
    .filter((id) => {
      const status = get(contentInstallationStatusAtoms(id));
      return status.action === 'complete';
    }),
);

export const BUSY_CONTENT_ELEMENTS_ATOM = atom((get) =>
  get(CONTENT_ELEMENTS_ATOM)
    .map((ce) => createExtensionID(ce))
    .filter((id) => {
      const status = get(contentInstallationStatusAtoms(id));
      return (
        status.action === 'download' ||
        status.action === 'install' ||
        status.action === 'uninstall'
      );
    }),
);

export const BUSY_CONTENT_COUNT = atom(0);
export const EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM = atom(false);

export const filteredContentElementsAtom = atom((get) =>
  get(CONTENT_ELEMENTS_ATOM)
    .filter((ce) =>
      get(UI_FILTER_SETTING_ATOM) ? ce.online && !ce.installed : true,
    )
    .filter(
      (ce) =>
        get(STORE_SHOW_ALL_EXTENSION_TYPES_ATOM).indexOf(ce.definition.type) !==
        -1,
    )
    .sort((a, b) => a.definition.name.localeCompare(b.definition.name)),
);

export const isContentInUseAtom = atom((get) =>
  get(CONTENT_ELEMENTS_ATOM).filter(
    (ce) =>
      get(ACTIVE_EXTENSIONS_ID_ATOM).indexOf(createExtensionID(ce)) !== -1 ||
      get(CONFIGURATION_DISK_STATE_ATOM)
        .map((ext) => createExtensionID(ext))
        .indexOf(createExtensionID(ce)) !== -1,
  ),
);

/**
 * Removal errors of every installed package for the Store rows, solved in short
 * slices between frames so showing installed content keeps the launcher responsive.
 */
const storeUninstallErrorsAtom = atom(async (get, { signal }) => {
  const errors = new Map<string, string[]>();
  const state = get(EXTENSION_STATE_INTERFACE_ATOM);
  await runBetweenFrames(
    (function* rows() {
      // eslint-disable-next-line no-restricted-syntax
      for (const ext of state.extensions) {
        const id = createExtensionID(ext);
        errors.set(id, yield* uninstallErrorSteps(state, [id]));
      }
    })(),
    signal,
  );
  return errors;
});

export const STORE_UNINSTALL_ERRORS_ATOM = loadable(storeUninstallErrorsAtom);

/**
 * The Store rows' removal errors, then every installed package's solve, for
 * each install state while subscribed: later checks and states reuse them.
 */
export const REMOVAL_CHECKS_WARMUP_ATOM = atom(async (get, { signal }) => {
  const state = get(EXTENSION_STATE_INTERFACE_ATOM);
  await get(storeUninstallErrorsAtom);
  if (!signal.aborted)
    await runBetweenFrames(solveInstalledSteps(state), signal);
});

export const SELECTED_UNINSTALL_ERRORS_ATOM = atom((get) => {
  const ids = get(CONTENT_INTERFACE_STATE_ATOM)
    .selected.filter((ce) => ce.installed)
    .map(createExtensionID);
  return ids.length
    ? planUninstall(get(EXTENSION_STATE_INTERFACE_ATOM), ids).errors
    : [];
});
