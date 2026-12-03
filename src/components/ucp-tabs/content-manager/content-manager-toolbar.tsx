import { useId } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { InstallButton } from './buttons/install-button';
import { CONTENT_INTERFACE_STATE_ATOM } from './state/atoms';
import { UninstallButton } from './buttons/uninstall-button';
import { REMOVE_OLD_VERSIONS_ATOM } from '../../../function/gui-settings/settings';
import { useMessage } from '../../general/message';
import Checkbox from '../../general/checkbox';
import '../common/discovery/discovery.css';

// eslint-disable-next-line import/prefer-default-export
export function ContentManagerToolbar() {
  const interfaceState = useAtomValue(CONTENT_INTERFACE_STATE_ATOM);
  const [removeOld, setRemoveOld] = useAtom(REMOVE_OLD_VERSIONS_ATOM);
  const localize = useMessage();
  const id = useId();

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
        onChange={setRemoveOld}
      />
      <div className="extension-manager-control__box__buttons--apply-button">
        {containsInstalled ? <UninstallButton /> : <InstallButton />}
      </div>
    </div>
  );
}
