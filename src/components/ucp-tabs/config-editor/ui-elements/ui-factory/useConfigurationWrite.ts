import { useSetAtom } from 'jotai';
import {
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../../../../../function/configuration/state';

/** Saves a value as the player's own setting: user and full configuration, marked touched. */
function useConfigurationWrite(url: string) {
  const setUserConfiguration = useSetAtom(CONFIGURATION_USER_REDUCER_ATOM);
  const setConfiguration = useSetAtom(CONFIGURATION_FULL_REDUCER_ATOM);
  const setConfigurationTouched = useSetAtom(
    CONFIGURATION_TOUCHED_REDUCER_ATOM,
  );
  return (value: unknown) => {
    setUserConfiguration({ type: 'set-multiple', value: { [url]: value } });
    setConfiguration({ type: 'set-multiple', value: { [url]: value } });
    setConfigurationTouched({ type: 'set-multiple', value: { [url]: true } });
  };
}

export default useConfigurationWrite;
