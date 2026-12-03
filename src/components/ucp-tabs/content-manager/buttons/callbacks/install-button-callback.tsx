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

/** Installs the selection with its missing dependencies; true when all installed. */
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

    const solution = tree!.dependenciesForMultiple(ids);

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

/**
 * Installs a newer Store version with its missing dependencies. After the reload
 * that discovers it, an active older version is upgraded in place together with
 * the new version's dependencies. With "Remove old versions after an update" on,
 * Apply or the save before launch removes the old version once the saved profile
 * no longer uses it.
 */
export async function updateContentCallback(update: ContentElement) {
  const store = getStore();
  const { name, version } = update.definition;
  const wasActive = store
    .get(EXTENSION_STATE_INTERFACE_ATOM)
    .activeExtensions.some((ext) => ext.name === name);
  const installed = await installContentButtonCallback(
    { ...store.get(CONTENT_INTERFACE_STATE_ATOM), selected: [update] },
    store.get(CONTENT_ELEMENTS_ATOM),
    store.get(CONTENT_TREE_ATOM),
  );
  if (
    !installed ||
    !(await showModalOkCancel({
      title: 'extensions.reload.required.title',
      message: 'extensions.reload.required.message',
    }))
  )
    return;
  await reloadCurrentGameFolder();
  // A profile waiting for a family choice is not loaded yet; the Upgrade button covers it.
  if (!wasActive || store.get(PROFILE_NOT_LOADED_ATOM)) return;
  const state = store.get(EXTENSION_STATE_INTERFACE_ATOM);
  const current = state.activeExtensions.find((ext) => ext.name === name);
  const next = state.extensions.find(
    (ext) => ext.name === name && ext.version === version,
  );
  if (!current || !next || current === next) return;
  const closure =
    state.tree.copy().extensionDependenciesFor(next).extensions ?? [];
  await upgradeExtensionsCallback(
    [{ extension: current, upgrades: [next] }],
    true,
    [name, ...closure.map((ext) => ext.name)],
  );
}
