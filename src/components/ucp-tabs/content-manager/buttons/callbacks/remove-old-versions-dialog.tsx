import { useId, useState } from 'react';
import { useAtom } from 'jotai';
import { Extension } from '../../../../../config/ucp/common';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import {
  KEPT_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_WARN_ATOM,
} from '../../../../../function/gui-settings/settings';
import { getStore } from '../../../../../hooks/jotai/base';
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

function KeepBox({
  extensionId,
  keep,
}: {
  extensionId: string;
  keep: Set<string>;
}) {
  const [checked, setChecked] = useState(false);
  const localize = useMessage();
  const id = useId();
  return (
    <label className="discovery-sword discovery-option" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          setChecked(event.target.checked);
          if (event.target.checked) keep.add(extensionId);
          else keep.delete(extensionId);
        }}
      />
      <span>{localize('store.removeOldVersions.keep')}</span>
    </label>
  );
}

/**
 * Resolves to the versions to remove, or undefined on Cancel.
 * On OK, ticked versions are saved as kept and left out.
 */
// eslint-disable-next-line import/prefer-default-export
export async function confirmOldVersionRemoval(extensions: Extension[]) {
  const keep = new Set<string>();
  const confirmed = await showModalOkCancel({
    title: 'store.removeOldVersions.title',
    message: (localize) => (
      <>
        <p>{localize('store.removeOldVersions.message')}</p>
        <ul style={{ maxHeight: '40vh', overflowY: 'auto' }}>
          {extensions.map((ext) => (
            <li
              key={createExtensionID(ext)}
              className="d-flex align-items-center justify-content-between gap-3"
            >
              <span>
                {ext.definition['display-name'] || ext.name} ({ext.version})
              </span>
              <KeepBox extensionId={createExtensionID(ext)} keep={keep} />
            </li>
          ))}
        </ul>
        <DontWarnAgain />
      </>
    ),
  });
  if (!confirmed) return undefined;
  if (keep.size > 0) {
    const store = getStore();
    store.set(KEPT_VERSIONS_ATOM, [...store.get(KEPT_VERSIONS_ATOM), ...keep]);
  }
  return extensions.filter((ext) => !keep.has(createExtensionID(ext)));
}
