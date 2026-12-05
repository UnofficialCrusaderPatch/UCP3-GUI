import { useId } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { InstallButton } from './buttons/install-button';
import {
  CONTENT_INTERFACE_STATE_ATOM,
  LAST_CLICKED_CONTENT_ATOM,
} from './state/atoms';
import { UninstallButton } from './buttons/uninstall-button';
import {
  KEPT_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_ATOM,
} from '../../../function/gui-settings/settings';
import { createExtensionID } from '../../../function/global/constants/extension-id';
import { useMessage } from '../../general/message';
import '../common/discovery/discovery.css';

// eslint-disable-next-line import/prefer-default-export
export function ContentManagerToolbar() {
  const interfaceState = useAtomValue(CONTENT_INTERFACE_STATE_ATOM);
  const [removeOld, setRemoveOld] = useAtom(REMOVE_OLD_VERSIONS_ATOM);
  const lastClicked = useAtomValue(LAST_CLICKED_CONTENT_ATOM);
  const [kept, setKept] = useAtom(KEPT_VERSIONS_ATOM);
  const localize = useMessage();
  const id = useId();
  const keepId = useId();

  const containsInstalled =
    interfaceState.selected.filter((ce) => ce.installed).length > 0;

  return (
    <div className="extension-manager-control__box__buttons">
      <label className="discovery-sword discovery-option" htmlFor={id}>
        <input
          type="checkbox"
          checked={removeOld}
          id={id}
          onChange={(event) => setRemoveOld(event.target.checked)}
        />
        <span>{localize('store.toolbar.removeOldVersions')}</span>
      </label>
      {lastClicked?.installed && (
        <label
          className="discovery-sword discovery-option ms-3"
          htmlFor={keepId}
        >
          <input
            type="checkbox"
            checked={kept.includes(createExtensionID(lastClicked))}
            id={keepId}
            onChange={(event) => {
              const extensionId = createExtensionID(lastClicked);
              setKept(
                event.target.checked
                  ? [...kept, extensionId]
                  : kept.filter((entry) => entry !== extensionId),
              );
            }}
          />
          <span>{localize('store.toolbar.keepVersion')}</span>
        </label>
      )}
      <div className="extension-manager-control__box__buttons--apply-button">
        {containsInstalled ? <UninstallButton /> : <InstallButton />}
      </div>
    </div>
  );
}
