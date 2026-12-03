import { Form } from 'react-bootstrap';

import { useMemo } from 'react';

import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';

import {
  UCP2SliderChoiceContents,
  UCP2SliderChoiceContent,
  UCP2SliderChoiceDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import { CONFIGURATION_FULL_REDUCER_ATOM } from '../../../../../function/configuration/state';
import Logger from '../../../../../util/scripts/logging';
import { parseEnabledLogic } from '../enabled-logic';

import { formatToolTip } from '../tooltips';
import { createStatusBarMessage } from './StatusBarMessage';
import {
  CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  CONFIGURATION_LOCKS_REDUCER_ATOM,
  CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
} from '../../../../../function/configuration/derived-state';
import useConfigurationWrite from './useConfigurationWrite';
import RadioGroup from '../../../../general/radio-group';
import UCP2Frame from './UCP2Frame';

const LOGGER = new Logger('CreateUCP2SliderChoice.tsx');

function CreateUCP2SliderChoice(args: {
  spec: UCP2SliderChoiceDisplayConfigElement;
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
  const { url, text, tooltip, enabled, header } = spec;
  const write = useConfigurationWrite(url);
  const { contents } = spec;
  const { choices } = contents as UCP2SliderChoiceContents;
  // (
  //   spec as DisplayConfigElement & {
  //     contents: {
  //       choices: {
  //         name: string;
  //         enabled: boolean;
  //         slider: number;
  //         min: number;
  //         max: number;
  //         step: number;
  //         text: string;
  //       }[];
  //     };
  //   }
  // ).contents;
  let { [url]: value } = configuration as {
    [url: string]: {
      enabled: boolean;
      choice: string;
      choices: { [choice: string]: { enabled: boolean; slider: number } };
    };
  };

  const { [url]: defaultValue } = configurationDefaults as {
    [url: string]: {
      enabled: boolean;
      choice: string;
      choices: { [choice: string]: { enabled: boolean; slider: number } };
    };
  };

  const isEnabled = parseEnabledLogic(
    enabled,
    configuration,
    configurationDefaults,
  );
  const fullToolTip = formatToolTip(tooltip, url);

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

  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);

  const saveSlider = (name: string, slider: number) =>
    write({
      ...value,
      choices: { ...value.choices, [name]: { ...value.choices[name], slider } },
    });
  const onClickRadio = (newValue: string) =>
    write({ ...value, choice: newValue });

  const options = choices.map((choice: UCP2SliderChoiceContent) => {
    const factor =
      1 /
      // eslint-disable-next-line no-nested-ternary
      (choice.step === undefined ? 1 : choice.step === 0 ? 1 : choice.step);
    const v =
      value.choices[choice.name].slider === undefined
        ? 0
        : (value.choices[choice.name].slider as number) * factor;

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const localValueAtom = useMemo(() => atom(v), [v]);

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [localValue, setLocalValue] = useAtom(localValueAtom);

    const commitRange = () => {
      if (localValue !== v) saveSlider(choice.name, localValue / factor);
    };

    const slot = (state: { active: boolean; disabled: boolean }) => {
      const rowDisabled = state.disabled || !state.active;
      return (
        <div className="col" style={{ marginLeft: 0, marginBottom: 0 }}>
          <div className="row">
            <div className="col-auto">
              <Form.Label disabled={rowDisabled}>{choice.min}</Form.Label>
            </div>
            <div className="col-7">
              <Form.Range
                bsPrefix="ucp-slider"
                className="ucp-slider"
                min={choice.min * factor}
                max={choice.max * factor}
                step={choice.step * factor}
                id={`${url}-slider-${choice.name}`}
                value={localValue}
                onMouseUp={commitRange}
                onKeyUp={commitRange}
                onTouchEnd={commitRange}
                onChange={(event) => {
                  const rawValue = parseFloat(event.target.value);
                  setLocalValue(rawValue);
                }}
                disabled={rowDisabled}
              />
            </div>
            <div className="col-1">
              <Form.Label disabled={rowDisabled}>{choice.max}</Form.Label>
            </div>
            <div className="col-2">
              <Form.Control
                className="text-light fs-7 lh-1 text-end"
                key={`${url}-input`}
                style={{ backgroundColor: '#ab712d' }}
                type="number"
                min={choice.min as number}
                max={choice.max as number}
                step={choice.step}
                id={`${url}-input-${choice.name}`}
                // Tooltip stuff
                data-bs-toggle="tooltip"
                data-bs-placement="top"
                title={fullToolTip}
                // End of tooltip stuff
                value={localValue / factor}
                onChange={(event) => {
                  const rawValue = parseFloat(event.target.value);
                  setLocalValue(rawValue * factor);
                  saveSlider(choice.name, rawValue);
                }}
                disabled={rowDisabled}
              />
            </div>
          </div>
        </div>
      );
    };

    return { value: choice.name, label: choice.text, slot };
  });

  return (
    <UCP2Frame
      spec={spec}
      className="sword-checkbox"
      headerClassName="sword-checkbox d-flex align-items-center"
      enabled={value.enabled}
      onEnable={(checked) => write({ ...value, enabled: checked })}
      disabled={isDisabled}
      hoverHints={isEnabled}
      statusBarMessage={statusBarMessage}
    >
      <p>{text}</p>
      <div
        onMouseEnter={() => {
          setStatusBarMessage(statusBarMessage);
        }}
        onMouseLeave={() => {
          setStatusBarMessage(undefined);
        }}
      >
        <RadioGroup
          variant="sword"
          name={url}
          label={header}
          className={isDisabled ? 'disabled' : ''}
          value={value.choice}
          options={options}
          onSelect={onClickRadio}
          onReselect={onClickRadio}
          disabled={isDisabled || !value.enabled}
        />
      </div>
    </UCP2Frame>
  );
}

export default CreateUCP2SliderChoice;
