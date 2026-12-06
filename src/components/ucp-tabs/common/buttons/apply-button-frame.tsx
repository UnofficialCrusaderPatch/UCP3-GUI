import { useAtomValue, useSetAtom } from 'jotai';
import { CheckCircleFill } from 'react-bootstrap-icons';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { showModalOk } from '../../../modals/modal-ok';
import { CONFIG_DIRTY_STATE_ATOM } from './config-serialized-state';
import Message from '../../../general/message';
import { MessageType } from '../../../../localization/localization';

/** An Apply button: caption by dirty state, status bar hint and error dialog. */
function ApplyButtonFrame(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    dirtyCaption: MessageType;
    cleanCaption: MessageType;
    onApply: () => Promise<void>;
  },
) {
  const { dirtyCaption, cleanCaption, onApply, ...buttonProps } = props;
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);
  const configurationDirtyState = useAtomValue(CONFIG_DIRTY_STATE_ATOM);

  return (
    <button
      className="ucp-button ucp-button-variant"
      type="button"
      onMouseEnter={() => {
        setStatusBarMessage('config.tooltip.apply');
      }}
      onMouseLeave={() => {
        setStatusBarMessage(undefined);
      }}
      onClick={async () => {
        try {
          await onApply();
        } catch (e: unknown) {
          await showModalOk({
            title: 'error.capitalized',
            message: String(e),
          });
        }
      }}
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...buttonProps}
    >
      <div className="ucp-button-variant-button-text d-flex align-items-center">
        {configurationDirtyState ? (
          <>
            <span style={{ paddingRight: '5px' }} />
            <span className="ms-auto pe-4">
              <Message message={dirtyCaption} /> *
            </span>
          </>
        ) : (
          <>
            <span style={{ paddingRight: '10px' }} />
            <CheckCircleFill className="" color="green" />{' '}
            <span className="ms-auto pe-4">
              <Message message={cleanCaption} />
            </span>
          </>
        )}
      </div>
    </button>
  );
}

export default ApplyButtonFrame;
