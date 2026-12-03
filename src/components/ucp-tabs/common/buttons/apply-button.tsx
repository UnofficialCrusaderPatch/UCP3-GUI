import { useAtomValue } from 'jotai';
import {
  UCP_CONFIG_FILE_ATOM,
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_QUALIFIER_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../../../../function/configuration/state';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../function/extensions/state/state';
import { makeToast } from '../../../toasts/toasts-display';
import saveConfig from '../save-config';
import { removeOldVersions } from '../../content-manager/buttons/callbacks/uninstall-content';
import ApplyButtonFrame from './apply-button-frame';

function ApplyButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const file = useAtomValue(UCP_CONFIG_FILE_ATOM);
  const userConfiguration = useAtomValue(CONFIGURATION_USER_REDUCER_ATOM);
  const configuration = useAtomValue(CONFIGURATION_FULL_REDUCER_ATOM);
  const extensionsState = useAtomValue(EXTENSION_STATE_REDUCER_ATOM);
  const { activeExtensions } = extensionsState;

  const configurationQualifier = useAtomValue(
    CONFIGURATION_QUALIFIER_REDUCER_ATOM,
  );

  // eslint-disable-next-line func-style
  const setConfigStatus = (msg: string) => makeToast({ title: msg, body: '' });

  return (
    <ApplyButtonFrame
      dirtyCaption="apply"
      cleanCaption="applied"
      onApply={async () => {
        const result: string = await saveConfig(
          configuration,
          userConfiguration,
          file, // `${getCurrentFolder()}\\ucp3-gui-config-poc.yml`,
          extensionsState.explicitlyActivatedExtensions,
          activeExtensions,
          configurationQualifier,
        );
        setConfigStatus(result);
        await removeOldVersions();
      }}
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...props}
    />
  );
}

export default ApplyButton;
