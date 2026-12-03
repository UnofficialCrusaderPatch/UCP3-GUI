import { useId } from 'react';
import { useAtom } from 'jotai';
import { Extension } from '../../../../../config/ucp/common';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import { REMOVE_OLD_VERSIONS_WARN_ATOM } from '../../../../../function/gui-settings/settings';
import { useMessage } from '../../../../general/message';
import Checkbox from '../../../../general/checkbox';
import { showModalOkCancel } from '../../../../modals/modal-ok-cancel';
import '../../../common/discovery/discovery.css';

function DontWarnAgain() {
  const [warn, setWarn] = useAtom(REMOVE_OLD_VERSIONS_WARN_ATOM);
  const localize = useMessage();
  const id = useId();
  return (
    <Checkbox
      variant="caption"
      className="discovery-sword discovery-option"
      id={id}
      label={localize('store.removeOldVersions.dontWarn')}
      checked={!warn}
      onChange={(dontWarn) => setWarn(!dontWarn)}
    />
  );
}

/** Resolves to false when the player keeps the old versions this time. */
// eslint-disable-next-line import/prefer-default-export
export function confirmOldVersionRemoval(extensions: Extension[]) {
  return showModalOkCancel({
    title: 'store.removeOldVersions.title',
    message: (localize) => (
      <>
        <p>{localize('store.removeOldVersions.message')}</p>
        <ul style={{ maxHeight: '40vh', overflowY: 'auto' }}>
          {extensions.map((ext) => (
            <li key={createExtensionID(ext)}>
              {ext.definition['display-name'] || ext.name} ({ext.version})
            </li>
          ))}
        </ul>
        <DontWarnAgain />
      </>
    ),
  });
}
