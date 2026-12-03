import 'components/ucp-tabs/config-editor/ui-elements/ui-factory/specified/specified.css';

import { Accordion, Form } from 'react-bootstrap';

import { useMemo, useRef, useState } from 'react';

import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';

import {
  DisplayConfigElement,
  UCP2SliderChoiceContents,
  UCP2SliderChoiceContent,
  UCP2SliderChoiceDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import {
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../../../../../function/configuration/state';
import Logger from '../../../../../util/scripts/logging';
import { parseEnabledLogic } from '../enabled-logic';

import { formatToolTip } from '../tooltips';
import { createStatusBarMessage } from './StatusBarMessage';
import { ConfigPopover } from './popover/ConfigPopover';
import {
  CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  CONFIGURATION_LOCKS_REDUCER_ATOM,
  CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
} from '../../../../../function/configuration/derived-state';
import { createSpecifiedStyleIfSpecifiedAndTouched } from './specified/SpecifiedStyle';
import RadioGroup from '../../../../general/radio-group';

const LOGGER = new Logger('CreateUCP2SliderChoice.tsx');

function CreateUCP2SliderChoice(args: {
  spec: UCP2SliderChoiceDisplayConfigElement;
  disabled: boolean;
  className: string;
}) {
  const [configuration, setConfiguration] = useAtom(
    CONFIGURATION_FULL_REDUCER_ATOM,
  );
  const setUserConfiguration = useSetAtom(CONFIGURATION_USER_REDUCER_ATOM);
  const setConfigurationTouched = useSetAtom(
    CONFIGURATION_TOUCHED_REDUCER_ATOM,
  );
  const configurationDefaults = useAtomValue(
    CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  );
  const configurationLocks = useAtomValue(CONFIGURATION_LOCKS_REDUCER_ATOM);
  const configurationSuggestions = useAtomValue(
    CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
  );

  const { spec, disabled } = args;
  const { url, text, tooltip, enabled, header } = spec;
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

  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);

  // eslint-disable-next-line react/jsx-no-useless-fragment
  let headerElement = <></>;
  if (hasHeader) {
    headerElement = (
      <div className="sword-checkbox d-flex align-items-center">
        <input
          type="checkbox"
          className="me-2"
          id={`${url}-header`}
          key={`${url}-header`}
          checked={
            value.enabled === undefined ? false : (value.enabled as boolean)
          }
          onChange={(event) => {
            setUserConfiguration({
              type: 'set-multiple',
              value: Object.fromEntries([
                [url, { ...value, ...{ enabled: event.target.checked } }],
              ]),
            });
            setConfiguration({
              type: 'set-multiple',
              value: Object.fromEntries([
                [url, { ...value, ...{ enabled: event.target.checked } }],
              ]),
            });
            setConfigurationTouched({
              type: 'set-multiple',
              value: Object.fromEntries([[url, true]]),
            });
          }}
          disabled={isDisabled}
        />
        <label className="fs-6" htmlFor={`${url}-header`}>
          {header}
        </label>
      </div>
    );
  }

  const save = (newValue: typeof value) => {
    setUserConfiguration({
      type: 'set-multiple',
      value: Object.fromEntries([[url, newValue]]),
    });
    setConfiguration({
      type: 'set-multiple',
      value: Object.fromEntries([[url, newValue]]),
    });
    setConfigurationTouched({
      type: 'set-multiple',
      value: Object.fromEntries([[url, true]]),
    });
  };
  const saveSlider = (name: string, slider: number) =>
    save({
      ...value,
      choices: { ...value.choices, [name]: { ...value.choices[name], slider } },
    });
  const onClickRadio = (newValue: string) =>
    save({ ...value, choice: newValue });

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
                id={`${url}-slider`}
                value={localValue}
                onMouseUp={() => saveSlider(choice.name, localValue / factor)}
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
                id={`${url}-input`}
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

  const [showPopover, setShowPopover] = useState(false);
  const ref = useRef(null);

  const configurationTouched = useAtomValue(CONFIGURATION_TOUCHED_REDUCER_ATOM);
  const userConfiguration = useAtomValue(CONFIGURATION_USER_REDUCER_ATOM);
  const specifiedStyle = createSpecifiedStyleIfSpecifiedAndTouched(
    userConfiguration,
    configurationTouched,
    url,
  );

  return (
    <Accordion
      bsPrefix="ucp-accordion ui-element"
      className={`sword-checkbox  ${(spec.style || {}).className} ${specifiedStyle}`}
      onMouseEnter={() => {
        if (isEnabled) {
          setShowPopover(true);
          setStatusBarMessage(statusBarMessage);
        }
      }}
      onMouseLeave={() => {
        setShowPopover(false);
        setStatusBarMessage(undefined);
      }}
      ref={ref}
      style={(spec.style || {}).css}
    >
      <ConfigPopover show={showPopover} url={url} theRef={ref} />
      <Accordion.Header
        bsPrefix="ucp-accordion-header ucp-accordion-header-left-button"
        as="div"
      >
        {headerElement}
      </Accordion.Header>
      <Accordion.Body>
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
      </Accordion.Body>
    </Accordion>
  );
}

export default CreateUCP2SliderChoice;
