/* eslint-disable react/require-default-props */
import { useAtomValue, useSetAtom } from 'jotai';
import { Download } from 'react-bootstrap-icons';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { showModalOkCancel } from '../../../modals/modal-ok-cancel';
import { makeToast, ToastType } from '../../../toasts/toasts-display';
import { getStore } from '../../../../hooks/jotai/base';
import Message, { useMessage } from '../../../general/message';
import { BUSY_CONTENT_COUNT, CONTENT_UPDATES_ATOM } from '../state/atoms';
import { CONTENT_TREE_ATOM } from './callbacks/dependency-management';
import { updateContentCallback } from './callbacks/install-button-callback';

/** Updates every installed extension with a newer Store version in one batch. */
async function updateAllCallback() {
  const updates = [...getStore().get(CONTENT_UPDATES_ATOM).values()];
  if (updates.length === 0) return;
  const names = updates.map(
    ({ definition }) =>
      `${definition['display-name'] || definition.name} ${definition.version}`,
  );
  if (
    !(await showModalOkCancel({
      title: 'extensions.update.all',
      message: {
        key: 'extensions.update.all.confirm',
        args: { list: names.join('\n') },
      },
    }))
  )
    return;
  if (await updateContentCallback(updates, true))
    makeToast({
      title: 'extensions.update.all.done',
      body: () => names.join(', '),
      type: ToastType.SUCCESS,
    });
}

/** "Update all": the Store's Install style, or the Content tab's square icon. */
// eslint-disable-next-line import/prefer-default-export
export function UpdateAllButton(props: { square?: boolean }) {
  const { square } = props;
  const count = useAtomValue(CONTENT_UPDATES_ATOM).size;
  const busy = useAtomValue(BUSY_CONTENT_COUNT) > 0;
  const tree = useAtomValue(CONTENT_TREE_ATOM);
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);
  const localize = useMessage();

  let helpText = 'extensions.update.all.statusbar';
  if (count === 0) helpText = 'extensions.update.all.none';
  else if (busy) helpText = 'store.toolbar.install.notidle';

  return (
    <span
      className="d-inline-flex"
      title={localize(helpText)}
      onMouseEnter={() => setStatusBarMessage(helpText)}
      onMouseLeave={() => setStatusBarMessage(undefined)}
    >
      <button
        type="button"
        className={
          square
            ? 'ucp-button ucp-button--square text-light'
            : 'ucp-button ucp-button-variant h-100'
        }
        aria-label={localize('extensions.update.all')}
        disabled={count === 0 || busy || tree === undefined}
        onClick={updateAllCallback}
      >
        {square ? (
          <Download />
        ) : (
          <div className="ucp-button-variant-button-text d-flex align-items-center">
            <span className="ps-2">
              <Download />
            </span>
            <span className="ms-auto me-auto">
              <Message message="extensions.update.all" />
            </span>
            {count > 1 ? <span className="m-auto">( {count} )</span> : null}
          </div>
        )}
      </button>
    </span>
  );
}
