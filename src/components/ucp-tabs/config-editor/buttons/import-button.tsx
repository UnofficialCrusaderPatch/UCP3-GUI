import { useSetAtom } from 'jotai';
import { Folder } from 'react-bootstrap-icons';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { showModalOk } from '../../../modals/modal-ok';
import { makeToast } from '../../../toasts/toasts-display';
import { useCurrentGameFolder } from '../../../../function/game-folder/utils';
import importButtonCallback from '../../common/importing/import-button-callback';
import { MessageType } from '../../../../localization/localization';
import { useMessage } from '../../../general/message';

function ImportButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);

  const setConfigStatus = (msg: MessageType) =>
    makeToast({ title: msg, body: '' });

  const localize = useMessage();

  const gameFolder = useCurrentGameFolder();
  return (
    <button
      className="ucp-button ucp-button--square text-light"
      type="button"
      onClick={async () => {
        try {
          const report = await importButtonCallback(
            gameFolder,
            setConfigStatus,
            localize,
            '',
            { confirmSaveStateLoss: true },
          );
          if (report.status === 'fail') {
            if (report.reason === 'strategy') {
              await showModalOk({
                title: 'error.capitalized',
                message: `${report.message}`,
              });
            } else if (report.reason === 'file') {
              await showModalOk({
                title: 'error.capitalized',
                message: {
                  key: 'config.load.fail.message',
                  args: { err: report.message },
                },
              });
            } else {
              await showModalOk({
                title: 'error.capitalized',
                message: report.message,
              });
            }
          }
        } catch (e: unknown) {
          await showModalOk({
            title: 'error.capitalized',
            message: String(e),
          });
        }
      }}
      onMouseEnter={() => {
        setStatusBarMessage('config.tooltip.import');
      }}
      onMouseLeave={() => {
        setStatusBarMessage(undefined);
      }}
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...props}
    >
      <Folder />
    </button>
  );
}

export default ImportButton;
