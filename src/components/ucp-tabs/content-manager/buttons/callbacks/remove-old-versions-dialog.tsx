import { useId, useState } from 'react';
import { atom, useAtom, useAtomValue } from 'jotai';
import { Extension } from '../../../../../config/ucp/common';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import {
  KEPT_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_ATOM,
  REMOVE_OLD_VERSIONS_WARN_ATOM,
} from '../../../../../function/gui-settings/settings';
import { getStore } from '../../../../../hooks/jotai/base';
import Message, { useMessage } from '../../../../general/message';
import Checkbox from '../../../../general/checkbox';
import { showModalOkCancel } from '../../../../modals/modal-ok-cancel';
import {
  forceClearOverlayContent,
  setOverlayContent,
} from '../../../../overlay/overlay';
import '../../../common/discovery/discovery.css';
import '../../../extension-manager/extension-elements/extension-element/extension-element.css';

function SettingBox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const localize = useMessage();
  const id = useId();
  return (
    <Checkbox
      variant="caption"
      className="discovery-sword discovery-option"
      id={id}
      label={localize(label)}
      checked={checked}
      onChange={onChange}
    />
  );
}

function RemovalSettings() {
  const [remove, setRemove] = useAtom(REMOVE_OLD_VERSIONS_ATOM);
  const [warn, setWarn] = useAtom(REMOVE_OLD_VERSIONS_WARN_ATOM);
  return (
    <div className="d-flex flex-wrap column-gap-4">
      <SettingBox
        label="store.toolbar.removeOldVersions"
        checked={remove}
        onChange={setRemove}
      />
      <SettingBox
        label="store.removeOldVersions.dontWarn"
        checked={!warn}
        onChange={(dontWarn) => setWarn(!dontWarn)}
      />
    </div>
  );
}

function RemovalMessage({ savesProfile }: { savesProfile: boolean }) {
  const localize = useMessage();
  if (!useAtomValue(REMOVE_OLD_VERSIONS_ATOM))
    return <p>{localize('store.removeOldVersions.off')}</p>;
  return (
    <p>
      {localize('store.removeOldVersions.message')}
      {savesProfile && ` ${localize('store.removeOldVersions.saves')}`}
    </p>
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
  return (
    <SettingBox
      label="store.removeOldVersions.keep"
      checked={checked}
      onChange={(value) => {
        setChecked(value);
        if (value) keep.add(extensionId);
        else keep.delete(extensionId);
      }}
    />
  );
}

/**
 * Resolves to the versions to remove, or undefined on Cancel or when removal was
 * turned off. On OK, ticked versions are saved as kept and left out.
 */
export async function confirmOldVersionRemoval(
  extensions: Extension[],
  savesProfile: boolean,
) {
  const keep = new Set<string>();
  const confirmed = await showModalOkCancel({
    textured: true,
    title: 'store.removeOldVersions.title',
    message: () => (
      <>
        <RemovalMessage savesProfile={savesProfile} />
        <ul
          className="parchment-box list-unstyled mb-3"
          style={{ maxHeight: '40vh' }}
        >
          {extensions.map((ext) => (
            <li
              key={createExtensionID(ext)}
              className="extension-element align-items-center gap-3"
            >
              <span className="extension-name-box">
                {ext.definition['display-name'] || ext.name}
              </span>
              <span>{ext.version}</span>
              <KeepBox extensionId={createExtensionID(ext)} keep={keep} />
            </li>
          ))}
        </ul>
        <RemovalSettings />
      </>
    ),
  });
  const store = getStore();
  if (!confirmed || !store.get(REMOVE_OLD_VERSIONS_ATOM)) return undefined;
  if (keep.size > 0)
    store.set(KEPT_VERSIONS_ATOM, [...store.get(KEPT_VERSIONS_ATOM), ...keep]);
  return extensions.filter((ext) => !keep.has(createExtensionID(ext)));
}

const REMOVAL_PROGRESS_ATOM = atom({ done: 0, total: 0 });

function RemovalProgress() {
  const { done, total } = useAtomValue(REMOVAL_PROGRESS_ATOM);
  return (
    <div className="flex-default">
      <div className="ornament-border ucp-modal-textured px-4 py-3">
        <Message
          message={{
            key: 'store.removeOldVersions.progress',
            args: { done: String(done), total: String(total) },
          }}
        />
      </div>
    </div>
  );
}

/** Shows how many of `total` old versions are removed, over the launcher. */
export function showRemovalProgress(total: number, done = 0) {
  getStore().set(REMOVAL_PROGRESS_ATOM, { done, total });
  if (done === 0) setOverlayContent(RemovalProgress);
}

export function hideRemovalProgress() {
  forceClearOverlayContent();
}
