import { useId } from 'react';
import { useAtom } from 'jotai';
import { Extension } from '../../../../../config/ucp/common';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import { REMOVE_OLD_VERSIONS_WARN_ATOM } from '../../../../../function/gui-settings/settings';
import { useMessage } from '../../../../general/message';
import { showModalOkCancel } from '../../../../modals/modal-ok-cancel';
import '../../../common/discovery/discovery.css';

function DontWarnAgain() {
  const [warn, setWarn] = useAtom(REMOVE_OLD_VERSIONS_WARN_ATOM);
  const localize = useMessage();
  const id = useId();
  return (
    <label className="discovery-sword discovery-option" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={!warn}
        onChange={(event) => setWarn(!event.target.checked)}
      />
      <span>{localize('store.removeOldVersions.dontWarn')}</span>
    </label>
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
