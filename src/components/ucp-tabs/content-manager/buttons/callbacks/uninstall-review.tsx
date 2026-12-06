import { useId, useState } from 'react';
import { UninstallPlan } from '../../../../../function/extensions/dependency-management/uninstall';
import { createExtensionID } from '../../../../../function/global/constants/extension-id';
import Message from '../../../../general/message';
import Checkbox from '../../../../general/checkbox';
import { showModalOkCancel } from '../../../../modals/modal-ok-cancel';

function UninstallReview({
  plan,
  cleanup,
  onChange,
  recoverable,
}: {
  plan: UninstallPlan;
  cleanup: UninstallPlan;
  onChange: (clean: boolean) => void;
  recoverable: (ext: UninstallPlan['selected'][number]) => boolean;
}) {
  const [clean, setClean] = useState(false);
  const id = useId();
  const list = (extensions: UninstallPlan['selected']) =>
    extensions.map((ext) => (
      <li key={createExtensionID(ext)}>
        {ext.definition['display-name'] || ext.name} ({ext.version}) —{' '}
        <Message
          message={
            recoverable(ext)
              ? 'content.uninstallation.recoverable'
              : 'content.uninstallation.unrecoverable'
          }
        />
      </li>
    ));
  return (
    <div>
      <strong>
        <Message message="content.uninstallation.selected" />
      </strong>
      <ul>{list(plan.selected)}</ul>
      {!!plan.dependents.length && (
        <>
          <strong>
            <Message message="content.uninstallation.dependents" />
          </strong>
          <ul>{list(plan.dependents)}</ul>
        </>
      )}
      {!!cleanup.unused.length && !cleanup.errors.length && (
        <>
          <Checkbox
            variant="caption"
            className="discovery-sword"
            id={id}
            label={<Message message="content.uninstallation.cleanup" />}
            checked={clean}
            onChange={(checked) => {
              setClean(checked);
              onChange(checked);
            }}
          />
          {clean && <ul>{list(cleanup.unused)}</ul>}
          <p>
            <Message message="content.uninstallation.cleanup.help" />
          </p>
        </>
      )}
      <p>
        <Message message="content.uninstallation.recover.help" />
      </p>
    </div>
  );
}

// eslint-disable-next-line import/prefer-default-export
export async function confirmUninstall(
  plan: UninstallPlan,
  cleanup: UninstallPlan,
  recoverable: (ext: UninstallPlan['selected'][number]) => boolean,
) {
  let clean = false;
  const confirmed = await showModalOkCancel({
    title: 'content.uninstallation.review.title',
    message: 'content.uninstallation.review.message',
    ok: 'store.content.uninstall',
    children: (
      <UninstallReview
        plan={plan}
        cleanup={cleanup}
        recoverable={recoverable}
        onChange={(value) => {
          clean = value;
        }}
      />
    ),
  });
  if (!confirmed) return undefined;
  return clean ? cleanup : plan;
}
