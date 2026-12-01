import { useAtomValue, useSetAtom } from 'jotai';
import { XSquare } from 'react-bootstrap-icons';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import {
  BUSY_CONTENT_COUNT,
  CONTENT_INTERFACE_STATE_ATOM,
  SELECTED_UNINSTALL_ERRORS_ATOM,
} from '../state/atoms';
import Logger from '../../../../util/scripts/logging';
import { uninstallContentButtonCallback } from './callbacks/uninstall-button-callback';
import Message, { useMessage } from '../../../general/message';
import { MessageType } from '../../../../localization/localization';

export const LOGGER = new Logger('uninstall-button.tsx');

// eslint-disable-next-line import/prefer-default-export
export function UninstallButton(
  props: React.ButtonHTMLAttributes<HTMLButtonElement>,
) {
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);

  const interfaceState = useAtomValue(CONTENT_INTERFACE_STATE_ATOM);
  const selectionCount = interfaceState.selected.length;
  const installed = interfaceState.selected.filter((ce) => ce.installed);
  const installedCount = installed.length;
  const onlineOnlyCount = interfaceState.selected.filter(
    (ce) => !ce.installed && ce.online,
  ).length;
  const deprecated = interfaceState.selected.filter(
    (ce) => ce.installed && !ce.online,
  );

  const busyCount = useAtomValue(BUSY_CONTENT_COUNT);
  const removalErrors = useAtomValue(SELECTED_UNINSTALL_ERRORS_ATOM);

  const countElement =
    selectionCount < 2 ? (
      <span />
    ) : (
      <span className="m-auto">( {selectionCount} )</span>
    );

  const localize = useMessage();
  let enabled = true;
  let helpText: MessageType = 'store.toolbar.uninstall.selected';
  if (installedCount === 0) {
    enabled = false;
    helpText = 'store.toolbar.uninstall.noselection';
  } else if (onlineOnlyCount > 0) {
    enabled = false;
    helpText = 'store.toolbar.uninstall.cannot';
  } else if (busyCount > 0) {
    enabled = false;
    helpText = 'store.toolbar.uninstall.notidle';
  } else if (removalErrors.length) {
    enabled = false;
    helpText = {
      key: 'store.toolbar.uninstall.dependencies',
      args: { lst: removalErrors.join('\n') },
    };
  }

  return (
    <div
      onMouseEnter={() => {
        setStatusBarMessage(helpText);
      }}
      onMouseLeave={() => {
        setStatusBarMessage(undefined);
      }}
      title={localize(helpText)}
    >
      <button
        className="ucp-button ucp-button-variant"
        disabled={!enabled}
        type="button"
        onClick={async () => {
          await uninstallContentButtonCallback(installed, deprecated);
        }}
        // eslint-disable-next-line react/jsx-props-no-spreading
        {...props}
      >
        <div className="ucp-button-variant-button-text d-flex align-items-center">
          <span className="ps-2">
            <XSquare />
          </span>
          <span className="ms-auto me-auto">
            <Message message="store.content.uninstall" />
          </span>
          {countElement}
        </div>
      </button>
    </div>
  );
}
