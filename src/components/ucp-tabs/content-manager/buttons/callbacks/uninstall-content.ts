import { gt, valid } from 'semver';
import { ContentElement } from '../../../../../function/content/types/content-element';
import { Extension } from '../../../../../config/ucp/common';
import {
  SolverSteps,
  stateWithoutExtensions,
  uninstallErrorSteps,
} from '../../../../../function/extensions/dependency-management/uninstall';
import { ExtensionsState } from '../../../../../function/extensions/extensions-state';
import { UCP_CONFIG_FILE_ATOM } from '../../../../../function/configuration/state';
import {
  PROFILE_NOT_LOADED_ATOM,
  saveCurrentConfig,
} from '../../../common/save-config';
import { CONFIGURATION_DISK_STATE_ATOM } from '../../../../../function/extensions/state/disk';
import { EXTENSION_STATE_INTERFACE_ATOM } from '../../../../../function/extensions/state/state';
import { GAME_FOLDER_ATOM } from '../../../../../function/game-folder/interface';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import {
  UCP_MODULES_FOLDER,
  UCP_PLUGINS_FOLDER,
} from '../../../../../function/global/constants/file-constants';
import {
  KEPT_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_WARN_ATOM,
} from '../../../../../function/gui-settings/settings';
import { getStore } from '../../../../../hooks/jotai/base';
import { removeDir, removeFile } from '../../../../../tauri/tauri-files';
import Logger from '../../../../../util/scripts/logging';
import { runBetweenFrames } from '../../../../../util/scripts/util';
import {
  BUSY_CONTENT_COUNT,
  CONTENT_ELEMENTS_ATOM,
  CONTENT_INTERFACE_STATE_ATOM,
  EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM,
  LAST_CLICKED_CONTENT_ATOM,
} from '../../state/atoms';
import {
  ErrorContentMutationResult,
  OkayContentMutationResult,
} from '../../types/content-store-mutation-result';
import { createStatusSetter } from './status';
import {
  confirmOldVersionRemoval,
  hideRemovalProgress,
  showRemovalProgress,
} from './remove-old-versions-dialog';

const LOGGER = new Logger('uninstall-content.ts');

export async function uninstallContent(ce: ContentElement) {
  const gameFolder = getStore().get(GAME_FOLDER_ATOM);
  // Discovery accepts modules as zip files or, in developer mode, as folders.
  const path =
    ce.extension?.io.path ??
    (ce.definition.type === 'module'
      ? `${gameFolder}/${UCP_MODULES_FOLDER}${ce.definition.name}-${ce.definition.version}.zip`
      : `${gameFolder}/${UCP_PLUGINS_FOLDER}${ce.definition.name}-${ce.definition.version}`);

  if (path.endsWith('.zip')) {
    const result = await removeFile(path, false);
    const result2 = await removeFile(`${path}.sig`, true);

    let err: string = '';

    if (result.isErr()) {
      err = `${result.err().get()}`;
      LOGGER.msg(err);
    }

    if (result2.isErr()) {
      err = `${result2.err().get()}`;
      LOGGER.msg(err);
    }

    if (result.isOk() && result2.isOk()) {
      return {
        contentElement: ce,
        status: 'ok',
        type: 'uninstall',
      } as OkayContentMutationResult;
    }
    return {
      contentElement: ce,
      status: 'error',
      message: err,
      type: 'uninstall',
    } as ErrorContentMutationResult;
  }

  const result = await removeDir(path, true);
  if (result.isErr()) {
    const err = `${result.err().get()}`;
    LOGGER.msg(err);
    return {
      contentElement: ce,
      status: 'error',
      message: err,
      type: 'uninstall',
    } as ErrorContentMutationResult;
  }

  return {
    contentElement: ce,
    status: 'ok',
    type: 'uninstall',
  } as OkayContentMutationResult;
}

// eslint-disable-next-line import/prefer-default-export
export function uninstallContents(
  contentElements: ContentElement[],
  onSettled?: (result?: unknown) => void,
) {
  return Promise.all(
    contentElements.map(async (ce) => {
      const setStatus = createStatusSetter(ce);

      setStatus({
        action: 'uninstall',
        progress: 30,
        name: ce.definition.name,
        version: ce.definition.version,
      });

      try {
        const uninstallResult = await uninstallContent(ce);

        if (uninstallResult.status !== 'ok') {
          setStatus({
            action: 'error',
            /* todo:locale: */
            message: uninstallResult.message,
            name: ce.definition.name,
            version: ce.definition.version,
          });
          return {
            contentElement: ce,
            status: 'error',
            message: uninstallResult.message,
            type: 'uninstall',
          } as ErrorContentMutationResult;
        }
      } catch (e: unknown) {
        const err = `${e}`;
        setStatus({
          action: 'error',
          /* todo:locale: */
          message: err,
          name: ce.definition.name,
          version: ce.definition.version,
        });
        return {
          contentElement: ce,
          status: 'error',
          message: err,
          type: 'uninstall',
        } as ErrorContentMutationResult;
      } finally {
        if (onSettled) onSettled();
      }

      // eslint-disable-next-line no-param-reassign
      ce.installed = false;

      setStatus({
        action: 'idle',
        name: ce.definition.name,
        version: ce.definition.version,
      });

      return {
        contentElement: ce,
        status: 'ok',
        type: 'uninstall',
      } as OkayContentMutationResult;
    }),
  );
}

/** Drops removed packages from the Content tab selection. */
export function deselectUninstalled(removed: Set<string>) {
  const store = getStore();
  const content = store.get(CONTENT_ELEMENTS_ATOM);
  const selection = store.get(CONTENT_INTERFACE_STATE_ATOM);
  store.set(CONTENT_INTERFACE_STATE_ATOM, {
    ...selection,
    selected: content.filter(
      (ce) =>
        selection.selected.some(
          (selected) => createExtensionID(selected) === createExtensionID(ce),
        ) && !removed.has(createExtensionID(ce)),
    ),
  });
  const lastClicked = store.get(LAST_CLICKED_CONTENT_ATOM);
  if (lastClicked && removed.has(createExtensionID(lastClicked)))
    store.set(
      LAST_CLICKED_CONTENT_ATOM,
      content.find(
        (ce) => createExtensionID(ce) === createExtensionID(lastClicked),
      ),
    );
}

/** The largest subset found of `candidates` that can be removed together. */
function* removableTogether(
  state: ExtensionsState,
  candidates: Extension[],
): SolverSteps<Extension[]> {
  const ids = candidates.map(createExtensionID);
  if ((yield* uninstallErrorSteps(state, ids)).length === 0) return candidates;
  // Dependents go first: a provider becomes removable once its dependents are.
  const chosen: string[] = [];
  let size = -1;
  while (chosen.length !== size) {
    size = chosen.length;
    // eslint-disable-next-line no-restricted-syntax
    for (const id of ids)
      if (
        !chosen.includes(id) &&
        (yield* uninstallErrorSteps(state, [...chosen, id])).length === 0
      )
        chosen.push(id);
  }
  return candidates.filter((ext) => chosen.includes(createExtensionID(ext)));
}

/** Dependents before the packages they name, so a failed deletion leaves every provider. */
function dependentsFirst(extensions: Extension[]) {
  const rest = [...extensions];
  const order: Extension[] = [];
  while (rest.length) {
    const index = rest.findIndex(
      (ext) =>
        !rest.some(
          (other) => other !== ext && ext.name in other.definition.dependencies,
        ),
    );
    order.push(...rest.splice(Math.max(index, 0), 1));
  }
  return order;
}

/**
 * Call after an update of the extensions `updated`. Deletes installed versions of
 * those extensions that the setup doesn't use, when a newer version of the same
 * extension is installed, the Store list offers that exact version, and no other
 * installed package needs them. Without a loaded Store list nothing is deleted. The
 * saved profile counts as using its versions, except those the update replaced in
 * the setup: the profile is saved before one of them is deleted. Kept versions and
 * folder modules (developer copies) stay. Failures are logged.
 */
export async function removeOldVersions(updated: string[]) {
  const store = getStore();
  if (
    !store.get(REMOVE_OLD_VERSIONS_ATOM) ||
    store.get(BUSY_CONTENT_COUNT) > 0 ||
    store.get(EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM)
  )
    return;
  const state = store.get(EXTENSION_STATE_INTERFACE_ATOM);
  const active = new Set(state.activeExtensions.map(createExtensionID));
  const canSave =
    !store.get(PROFILE_NOT_LOADED_ATOM) && !!store.get(UCP_CONFIG_FILE_ATOM);
  const onDisk = new Set(
    store.get(CONFIGURATION_DISK_STATE_ATOM).map(createExtensionID),
  );
  const used = new Set([
    ...active,
    ...store
      .get(CONFIGURATION_DISK_STATE_ATOM)
      .filter((ext) => !canSave || !updated.includes(ext.name))
      .map(createExtensionID),
  ]);
  const kept = new Set(store.get(KEPT_VERSIONS_ATOM));
  const offered = new Set(
    store
      .get(CONTENT_ELEMENTS_ATOM)
      .filter((ce) => ce.installed && ce.online)
      .map(createExtensionID),
  );
  let pending = await runBetweenFrames(
    removableTogether(
      state,
      state.extensions.filter(
        (ext) =>
          updated.includes(ext.name) &&
          offered.has(createExtensionID(ext)) &&
          !used.has(createExtensionID(ext)) &&
          !kept.has(createExtensionID(ext)) &&
          (ext.type !== 'module' || ext.io.isZip) &&
          valid(ext.version) &&
          state.extensions.some(
            (other) =>
              other.name === ext.name &&
              valid(other.version) &&
              gt(other.version, ext.version),
          ),
      ),
    ),
  );
  if (!pending?.length) return;
  if (store.get(REMOVE_OLD_VERSIONS_WARN_ATOM)) {
    const confirmed = await confirmOldVersionRemoval(
      pending,
      pending.some((ext) => onDisk.has(createExtensionID(ext))),
    );
    if (!confirmed) return;
    // A kept version can still need one that was not kept.
    pending = await runBetweenFrames(removableTogether(state, confirmed));
  }
  // A dialog was open; never remove against a state that changed meanwhile.
  if (
    !pending?.length ||
    store.get(EXTENSION_STATE_INTERFACE_ATOM) !== state ||
    store.get(BUSY_CONTENT_COUNT) > 0
  )
    return;
  const ids = new Set(pending.map(createExtensionID));
  store.set(BUSY_CONTENT_COUNT, 1);
  store.set(EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM, true);
  const removed = new Set<string>();
  let inSync = true;
  try {
    // The saved profile must not name a deleted version.
    if (
      store
        .get(CONFIGURATION_DISK_STATE_ATOM)
        .some((ext) => ids.has(createExtensionID(ext)))
    )
      await saveCurrentConfig();
    showRemovalProgress(pending.length);
    // eslint-disable-next-line no-restricted-syntax
    for (const ext of dependentsFirst(pending)) {
      const id = createExtensionID(ext);
      const ce = store
        .get(CONTENT_ELEMENTS_ATOM)
        .find((entry) => entry.installed && createExtensionID(entry) === id);
      // eslint-disable-next-line no-await-in-loop
      const [result] = ce ? await uninstallContents([ce]) : [];
      if (result?.status !== 'ok') {
        inSync = false;
        LOGGER.msg(
          `Could not remove old version ${id}: ${result?.message ?? 'not installed'}`,
        ).warn();
        break;
      }
      removed.add(id);
      showRemovalProgress(pending.length, removed.size);
    }
    if (store.get(EXTENSION_STATE_INTERFACE_ATOM) !== state) inSync = false;
    else if (removed.size > 0)
      store.set(
        EXTENSION_STATE_INTERFACE_ATOM,
        stateWithoutExtensions(state, [...removed]),
      );
  } catch (error: unknown) {
    inSync = false;
    LOGGER.msg(`Could not remove old versions: ${error}`).warn();
  } finally {
    hideRemovalProgress();
    if (inSync) store.set(EXTENSIONS_STATE_IS_DISK_DIRTY_ATOM, false);
    store.set(BUSY_CONTENT_COUNT, 0);
    deselectUninstalled(removed);
  }
}
