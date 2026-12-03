import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { CONFIGURATION_TOUCHED_REDUCER_ATOM } from '../../../../function/configuration/state';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../function/extensions/state/state';
import { makeToast } from '../../../toasts/toasts-display';
import { CONFIG_EXTENSIONS_DIRTY_STATE_ATOM } from './config-serialized-state';
import { EXTENSION_EDITOR_STATE_ATOM } from '../extension-editor/extension-editor-state';
import { editorApplyButtonCallback } from './editor-apply-button-callback';
import ApplyButtonFrame from './apply-button-frame';

function EditorApplyButton(
  props: React.ButtonHTMLAttributes<HTMLButtonElement>,
) {
  const [extensionsState, setExtensionsState] = useAtom(
    EXTENSION_STATE_REDUCER_ATOM,
  );

  const setConfigStatus = (msg: string) => makeToast({ title: msg, body: '' });

  const setDirtyState = useSetAtom(CONFIG_EXTENSIONS_DIRTY_STATE_ATOM);

  const editorState = useAtomValue(EXTENSION_EDITOR_STATE_ATOM);

  const setConfigurationTouched = useSetAtom(
    CONFIGURATION_TOUCHED_REDUCER_ATOM,
  );

  // eslint-disable-next-line react/jsx-no-useless-fragment
  if (editorState.state !== 'active') return <></>;

  const { extension } = editorState;

  return (
    <ApplyButtonFrame
      dirtyCaption="editor.save.to.extension"
      cleanCaption="editor.saved"
      onApply={async () => {
        const result = await editorApplyButtonCallback(
          extensionsState,
          extension,
        );
        if (!result.apply) {
          return;
        }

        // Update state
        setConfigurationTouched({ type: 'clear-all' });

        setConfigStatus(`editor.saved`);

        setDirtyState(false);

        setExtensionsState(result.state);
      }}
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...props}
    />
  );
}

export default EditorApplyButton;
