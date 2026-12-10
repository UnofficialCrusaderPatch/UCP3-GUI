import { exists } from '../../tauri/compat/fs';
import { ToastType } from '../../components/toasts/toasts-display';
import { Error as FileUtilError } from '../../tauri/tauri-files';
import { extractZipToPath } from '../../tauri/tauri-invoke';
import Result from '../../util/structs/result';
import { UCP_FILES_STATE_ATOM } from '../ucp-files/ucp-state';
import { createRealBink } from '../ucp-files/create-real-bink';
import { activateUCP } from '../ucp-files/activate-ucp';
import { getStore } from '../../hooks/jotai/base';
import { initializeUCPVersion } from '../ucp-files/ucp-version';
import {
  GUI_LOCALIZATION_ATOM,
  MessageType,
  SimpleMessageType,
} from '../../localization/localization';
import Logger from '../../util/scripts/logging';
import { saveFirstTimeUseConfiguration } from '../game-folder/modifications/activate-first-time-use-extensions';
import { UCP_CONFIG_YML } from '../global/constants/file-constants';
import {
  BundledUpdateRollbackError,
  updateBundledExtensions,
} from './update-bundled-extensions';

// Bink results carry catalog messages; the installation reason is their text
async function throwLocalized(result: Result<void, MessageType>) {
  try {
    result.throwIfErr();
  } catch (message) {
    const localize = await getStore().get(GUI_LOCALIZATION_ATOM);
    // eslint-disable-next-line @typescript-eslint/no-throw-literal
    throw localize(message as SimpleMessageType);
  }
}

// eslint-disable-next-line import/prefer-default-export
export async function installUCPFromZip(
  zipFilePath: string,
  gameFolder: string,
  createStatusToast: (type: ToastType, status: MessageType) => void,
): Promise<Result<void, FileUtilError>> {
  return Result.tryAsync(async () => {
    const config = `${gameFolder}/${UCP_CONFIG_YML}`;
    const emptyFolder =
      !(await exists(`${gameFolder}/ucp`)) && !(await exists(config));
    await throwLocalized(await createRealBink());

    createStatusToast(ToastType.INFO, 'zip.extract');
    await extractZipToPath(zipFilePath, gameFolder);
    // A profile that came with the archive may pin the bundled versions
    const freshInstall = emptyFolder && !(await exists(config));

    // Force a refresh on this atom to ensure activateUCP() is dealing with the right IO state
    const versionResult = await initializeUCPVersion(gameFolder);
    if (freshInstall && versionResult.status === 'ok') {
      try {
        await updateBundledExtensions(gameFolder, versionResult.version);
      } catch (error) {
        if (error instanceof BundledUpdateRollbackError) throw error;
        new Logger('install-ucp-from-zip.ts')
          .msg(`Using bundled extensions; Store update unavailable: ${error}`)
          .warn();
      }
    }

    // Force a refresh on this atom to ensure activateUCP() is dealing with the right IO state
    getStore().set(UCP_FILES_STATE_ATOM);

    // Activate the UCP by default when installing
    await throwLocalized(await activateUCP());

    // An installation into an empty folder ends with a profile that loads: its
    // first configuration, or one from the archive or saved meanwhile
    if (emptyFolder) {
      try {
        await saveFirstTimeUseConfiguration(gameFolder, versionResult);
      } catch (error) {
        throw new Error(
          `The installation has no usable ${config}; the installed files were kept. ${error}`,
        );
      }
    }
  });
}
