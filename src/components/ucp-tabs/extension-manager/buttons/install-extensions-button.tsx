import { useSetAtom } from 'jotai';
import { PlusLg } from 'react-bootstrap-icons';
import { exists } from '../../../../tauri/compat/fs';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { showModalOk } from '../../../modals/modal-ok';
import ExtensionPack from '../../../../function/extensions/installation/extension-pack';
import { useCurrentGameFolder } from '../../../../function/game-folder/utils';
import { openFileDialog } from '../../../../tauri/tauri-dialog';
import Logger from '../../../../util/scripts/logging';
import { installExtension } from '../../../../function/extensions/installation/install-module';
import { ToastType, makeToast } from '../../../toasts/toasts-display';
import { reloadCurrentGameFolder } from '../../../../function/game-folder/modifications/reload-current-game-folder';
import { getStore } from '../../../../hooks/jotai/base';
import { GUI_LOCALIZATION_ATOM } from '../../../../localization/localization';

const LOGGER = new Logger('install-extensions-button.tsx');

export async function installExtensionsButtonCallback(
  gameFolder: string,
  location?: string,
) {
  let path = location;
  if (location === undefined) {
    const localize = await getStore().get(GUI_LOCALIZATION_ATOM);
    const result = await openFileDialog(gameFolder, [
      { name: localize('file.zip'), extensions: ['zip'] },
    ]);
    if (!result.isPresent()) {
      return false;
    }

    path = result.get();
  }

  if (path === undefined) return false;

  LOGGER.msg(`Trying to install extensions from: ${path}`).info();

  if (await exists(path)) {
    try {
      if (await ExtensionPack.isPack(path)) {
        const ep = await ExtensionPack.fromPath(path);

        try {
          await ep.install(`${gameFolder}/ucp`);
          makeToast({
            title: 'extensions.install.success.title',
            body: 'extensions.pack.install.success',
            type: ToastType.SUCCESS,
          });
          return true;
        } catch (e: unknown) {
          await showModalOk({
            title: 'error.capitalized',
            message: String(e),
          });
        } finally {
          await ep.close();
        }
        return false;
      }
      try {
        await installExtension(gameFolder, path);

        makeToast({
          title: 'extensions.install.success.title',
          body: 'extensions.install.success.message',
          type: ToastType.SUCCESS,
        });

        return true;
      } catch (e: unknown) {
        await showModalOk({
          title: 'error.capitalized',
          message: String(e),
        });
      }
      return false;
    } catch (e: unknown) {
      await showModalOk({
        title: 'error.capitalized',
        message: String(e),
      });
    }
  } else {
    LOGGER.msg(`Path does not exist: ${path}`).warn();
    await showModalOk({
      title: 'extensions.pack.create.path.error.title',
      message: {
        key: 'extensions.pack.create.path.error.message',
        args: { path },
      },
    });
  }
  return false;
}

// eslint-disable-next-line import/prefer-default-export
export function InstallExtensionButton() {
  const gameFolder = useCurrentGameFolder();

  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);
  return (
    <button
      type="button"
      className="ucp-button ucp-button--square text-light"
      onClick={async () => {
        try {
          await installExtensionsButtonCallback(gameFolder);

          await showModalOk({
            title: 'require.reload.title',
            message: 'require.reload.message',
          });

          reloadCurrentGameFolder();
        } catch (e: unknown) {
          await showModalOk({
            title: 'error.capitalized',
            message: String(e),
          });
        }
      }}
      onMouseEnter={() => {
        setStatusBarMessage('config.tooltip.install');
      }}
      onMouseLeave={() => {
        setStatusBarMessage(undefined);
      }}
    >
      <PlusLg />
    </button>
  );
}
