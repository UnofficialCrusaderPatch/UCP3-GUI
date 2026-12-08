import { gt, valid } from 'semver';
import { ContentInterfaceState } from '../../../../../function/content/state/content-interface-state';
import { ContentElement } from '../../../../../function/content/types/content-element';
import { DependencyTree } from '../../../../../function/extensions/dependency-management/dependency-resolution';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import { getStore } from '../../../../../hooks/jotai/base';
import { showModalOk } from '../../../../modals/modal-ok';
import { showModalOkCancel } from '../../../../modals/modal-ok-cancel';
import {
  BUSY_CONTENT_COUNT,
  CONTENT_ELEMENTS_ATOM,
  CONTENT_INTERFACE_STATE_ATOM,
  EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM,
} from '../../state/atoms';
import { CONTENT_TREE_ATOM } from './dependency-management';
import { EXTENSION_STATE_INTERFACE_ATOM } from '../../../../../function/extensions/state/state';
import { reloadCurrentGameFolder } from '../../../../../function/game-folder/modifications/reload-current-game-folder';
import { PROFILE_NOT_LOADED_ATOM } from '../../../common/save-config';
import { upgradeExtensionsCallback } from '../../../config-editor/buttons/upgrade-button';
import { ErrorContentMutationResult } from '../../types/content-store-mutation-result';
import { GUI_LOCALIZATION_ATOM } from '../../../../../localization/localization';
import { installOnlineContent } from './install-content';
import { removeOldVersions } from './uninstall-content';
import { moduleFamilyDefault } from '../../../../../function/extensions/dependency-management/families';

/** The family root and default member that come with each selected module. */
function moduleFamilies(
  selected: ContentElement[],
  elements: ContentElement[],
) {
  return selected.flatMap((ce) => {
    const family = moduleFamilyDefault(ce, elements);
    return family ? [family.root, family.member] : [];
  });
}

/**
 * Installs the selection with its missing dependencies, and each selected
 * module's family; true when all installed.
 */
export async function installContentButtonCallback(
  interfaceState: ContentInterfaceState,
  contentElements: ContentElement[],
  tree: DependencyTree | undefined,
): Promise<boolean> {
  function changeCount(value?: number) {
    const count = getStore().get(BUSY_CONTENT_COUNT);
    if (value === undefined) {
      getStore().set(BUSY_CONTENT_COUNT, count + 1);
    } else {
      getStore().set(BUSY_CONTENT_COUNT, count + value);
    }
  }

  try {
    // Lock the content tab, as we have to wait for
    // download and installation to be finished
    changeCount(1);

    const ids = interfaceState.selected.map((ec) => createExtensionID(ec));
    const families = moduleFamilies(interfaceState.selected, contentElements);

    // Without its family, a module still installs on its own.
    let solution = tree!.dependenciesForMultiple([
      ...new Set([...ids, ...families.map(createExtensionID)]),
    ]);
    if (solution.status !== 'OK' && families.length > 0)
      solution = tree!.dependenciesForMultiple(ids);

    if (solution.status !== 'OK') {
      await showModalOk({
        /* todo:locale: */
        title: 'extensions.install.fail.title',

        /* todo:locale: */
        message: {
          key: 'extensions.install.fail.message',
          args: {
            reason: solution.message,
          },
        },
      });
      return false;
    }

    const solutionIDs = solution.packages.map((p) => p.id);

    const notInstalledDependencies = contentElements
      // Retain elements that are in the solution
      .filter((ce) => solutionIDs.indexOf(createExtensionID(ce)) !== -1)
      // Retain elements that are not installed yet
      .filter((ce) => !ce.installed);

    // This corrects for the +1 we cheated in earlier
    changeCount(-1 + notInstalledDependencies.length);

    getStore().set(EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM, true);
    const results = await installOnlineContent(notInstalledDependencies, () => {
      changeCount(-1);
    });

    const localize = await getStore().get(GUI_LOCALIZATION_ATOM);
    const report = results
      .filter((r) => r.status === 'error')
      .map((r) =>
        localize({
          key: 'content.installation.report.row',
          args: {
            name: r.contentElement.definition.name,
            reason: localize((r as ErrorContentMutationResult).message),
          },
        }),
      )
      .join('\n');

    if (report.length > 0) {
      await showModalOk({
        /* todo:locale: */
        title: 'extensions.install.errors.title',
        /* todo:locale: */
        message: {
          key: 'extensions.install.errors.message',
          args: {
            report,
          },
        },
      });
    }
    return report.length === 0;
  } catch (err: any) {
    await showModalOk({
      /* todo:locale: */
      title: 'extensions.install.uncaught.title',
      /* todo:locale: */
      message: {
        key: 'error.reason',
        args: {
          reason: `${err.toString()}`,
        },
      },
    });
    return false;
  } finally {
    getStore().set(BUSY_CONTENT_COUNT, 0);
  }
}

/** Whether `ce` is newer than every installed version of its extension. */
export function isUpdate(ce: ContentElement) {
  const { name, version } = ce.definition;
  const named = getStore()
    .get(EXTENSION_STATE_INTERFACE_ATOM)
    .extensions.filter((ext) => ext.name === name);
  return (
    valid(version) !== null &&
    named.length > 0 &&
    named.every((ext) => valid(ext.version) && gt(version, ext.version))
  );
}

/**
 * Installs newer Store versions, and newer versions of an updated module's family
 * root and default member, with their missing dependencies. After the reload
 * that discovers them, active older versions are upgraded in place together with
 * the new versions' dependencies, and old versions are removed when "Remove old
 * versions after an update" is on. `confirmed` skips the reload and upgrade
 * questions; true when the updates installed.
 */
export async function updateContentCallback(
  selection: ContentElement[],
  confirmed = false,
) {
  const store = getStore();
  const updates = [
    ...selection,
    ...moduleFamilies(selection, store.get(CONTENT_ELEMENTS_ATOM)).filter(
      (ce) =>
        isUpdate(ce) &&
        !selection.some((s) => s.definition.name === ce.definition.name),
    ),
  ];
  const names = updates.map((update) => update.definition.name);
  const wasActive = store
    .get(EXTENSION_STATE_INTERFACE_ATOM)
    .activeExtensions.some((ext) => names.includes(ext.name));
  const installed = await installContentButtonCallback(
    { ...store.get(CONTENT_INTERFACE_STATE_ATOM), selected: updates },
    store.get(CONTENT_ELEMENTS_ATOM),
    store.get(CONTENT_TREE_ATOM),
  );
  if (
    !installed ||
    (!confirmed &&
      !(await showModalOkCancel({
        title: 'extensions.reload.required.title',
        message: 'extensions.reload.required.message',
      })))
  )
    return false;
  await reloadCurrentGameFolder();
  // A profile waiting for a family choice is not loaded yet; the Upgrade button covers it.
  if (wasActive && !store.get(PROFILE_NOT_LOADED_ATOM)) {
    const state = store.get(EXTENSION_STATE_INTERFACE_ATOM);
    const upgrades = updates.flatMap(({ definition: { name, version } }) => {
      const current = state.activeExtensions.find((ext) => ext.name === name);
      const next = state.extensions.find(
        (ext) => ext.name === name && ext.version === version,
      );
      return current && next && current !== next
        ? [{ extension: current, upgrades: [next] }]
        : [];
    });
    const closure = upgrades.flatMap(
      ({ upgrades: [next] }) =>
        state.tree.copy().extensionDependenciesFor(next).extensions ?? [],
    );
    await upgradeExtensionsCallback(
      upgrades,
      true,
      [
        ...upgrades.map(({ extension }) => extension.name),
        ...closure.map((ext) => ext.name),
      ],
      confirmed,
    );
  }
  await removeOldVersions(names);
  return true;
}
