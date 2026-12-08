import { useId } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { InstallButton } from './buttons/install-button';
import {
  CONTENT_INTERFACE_STATE_ATOM,
  LAST_CLICKED_CONTENT_ATOM,
} from './state/atoms';
import { UninstallButton } from './buttons/uninstall-button';
import { UpdateAllButton } from './buttons/update-all-button';
import {
  KEPT_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_WARN_ATOM,
} from '../../../function/gui-settings/settings';
import { createExtensionID } from '../../../function/global/constants/extension-id';
import { useMessage } from '../../general/message';
import Checkbox from '../../general/checkbox';
import '../common/discovery/discovery.css';

// eslint-disable-next-line import/prefer-default-export
export function ContentManagerToolbar() {
  const interfaceState = useAtomValue(CONTENT_INTERFACE_STATE_ATOM);
  const [removeOld, setRemoveOld] = useAtom(REMOVE_OLD_VERSIONS_ATOM);
  const setWarn = useSetAtom(REMOVE_OLD_VERSIONS_WARN_ATOM);
  const lastClicked = useAtomValue(LAST_CLICKED_CONTENT_ATOM);
  const [kept, setKept] = useAtom(KEPT_VERSIONS_ATOM);
  const localize = useMessage();
  const id = useId();
  const keepId = useId();

  const containsInstalled =
    interfaceState.selected.filter((ce) => ce.installed).length > 0;

  return (
    <div className="extension-manager-control__box__buttons">
      <Checkbox
        variant="caption"
        className="discovery-sword discovery-option"
        id={id}
        label={localize('store.toolbar.removeOldVersions')}
        checked={removeOld}
        onChange={(checked) => {
          setRemoveOld(checked);
          setWarn(true);
        }}
      />
      {lastClicked?.installed && (
        <Checkbox
          variant="caption"
          className="discovery-sword discovery-option ms-3"
          id={keepId}
          label={localize('store.toolbar.keepVersion')}
          checked={kept.includes(createExtensionID(lastClicked))}
          onChange={(checked) => {
            const extensionId = createExtensionID(lastClicked);
            setKept(
              checked
                ? [...kept, extensionId]
                : kept.filter((entry) => entry !== extensionId),
            );
          }}
        />
      )}
      <div className="extension-manager-control__box__buttons--apply-button d-flex gap-2">
        <UpdateAllButton />
        {containsInstalled ? <UninstallButton /> : <InstallButton />}
      </div>
    </div>
  );
}
