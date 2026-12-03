import { useAtomValue } from 'jotai';
import {
  ChoiceContents,
  DisplayConfigElement,
  UCP2RadioGroupDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { CONFIGURATION_FULL_REDUCER_ATOM } from '../../../../../function/configuration/state';
import Logger from '../../../../../util/scripts/logging';
import { parseEnabledLogic } from '../enabled-logic';
import { createStatusBarMessage } from './StatusBarMessage';
import {
  CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  CONFIGURATION_LOCKS_REDUCER_ATOM,
  CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
} from '../../../../../function/configuration/derived-state';
import useConfigurationWrite from './useConfigurationWrite';
import RadioGroup from '../../../../general/radio-group';
import UCP2Frame from './UCP2Frame';

const LOGGER = new Logger('CreateUCP2RadioGroup.tsx');

function CreateUCP2RadioGroup(args: {
  spec: UCP2RadioGroupDisplayConfigElement;
  disabled: boolean;
  className: string;
}) {
  const configuration = useAtomValue(CONFIGURATION_FULL_REDUCER_ATOM);
  const configurationDefaults = useAtomValue(
    CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  );
  const configurationLocks = useAtomValue(CONFIGURATION_LOCKS_REDUCER_ATOM);
  const configurationSuggestions = useAtomValue(
    CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
  );

  const { spec, disabled } = args;
  const { url, text, enabled, header } = spec;
  const write = useConfigurationWrite(url);
  const { contents } = spec;
  const { choices } = contents as ChoiceContents;
  let { [url]: value } = configuration as {
    [url: string]: { enabled: boolean; choice: string };
  };
  const { [url]: defaultValue } = configurationDefaults as {
    [url: string]: { enabled: boolean; choice: string };
  };
  const isEnabled = parseEnabledLogic(
    enabled,
    configuration,
    configurationDefaults,
  );

  // const hasWarning = configurationWarnings[url] !== undefined;
  const { hasHeader } = spec as DisplayConfigElement & {
    hasHeader: boolean;
  };

  if (value === undefined) {
    LOGGER.msg(`value not defined (no default specified?) for: ${url}`).error();

    if (defaultValue === undefined) {
      const err = `value and default value not defined for: ${url}`;
      LOGGER.msg(err).error();
      throw Error(err);
    } else {
      LOGGER.msg(`default value for ${url}: {}`, defaultValue).debug();
      value = defaultValue;
    }
  }

  const statusBarMessage = createStatusBarMessage(
    disabled,
    !isEnabled,
    configurationLocks[url] !== undefined,
    enabled,
    configurationLocks[url],
    configurationSuggestions[url] !== undefined,
    configurationSuggestions[url],
  );
  const isDisabled =
    disabled || !isEnabled || configurationLocks[url] !== undefined;

  const onRadioClick = (newValue: string) => {
    write({ ...value, ...{ choice: newValue } });
  };

  return (
    <UCP2Frame
      spec={spec}
      className="col sword-checkbox"
      style={{ marginLeft: 0, marginBottom: 0 }}
      headerClassName="sword-checkbox"
      enabled={value.enabled}
      onEnable={(checked) => {
        write({ ...value, ...{ enabled: checked } });
      }}
      disabled={isDisabled}
      hoverHints={isEnabled}
      statusBarMessage={statusBarMessage}
    >
      <div>
        <label className="form-check-label" htmlFor={`${url}-choice`}>
          {!hasHeader && header}
          {text}
        </label>
      </div>
      <div className="row">
        <RadioGroup
          variant="sword"
          name={url}
          label={header}
          className={!value.enabled || isDisabled ? 'disabled' : ''}
          value={value.choice}
          options={choices.map((choice) => ({
            value: choice.name,
            label: choice.text,
            description: choice.subtext,
          }))}
          onSelect={onRadioClick}
          onReselect={onRadioClick}
          disabled={!value.enabled || isDisabled}
        />
      </div>
    </UCP2Frame>
  );
}

export default CreateUCP2RadioGroup;
