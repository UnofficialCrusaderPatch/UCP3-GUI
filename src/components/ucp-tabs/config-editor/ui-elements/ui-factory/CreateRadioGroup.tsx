import 'components/ucp-tabs/config-editor/ui-elements/ui-factory/specified/specified.css';

import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Form } from 'react-bootstrap';
import { useState, useRef, useContext } from 'react';
import ConfigTableCellContext from './ConfigTableCellContext';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import {
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
  CONFIGURATION_WARNINGS_REDUCER_ATOM,
} from '../../../../../function/configuration/state';

import {
  ChoiceContents,
  RadioGroupDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { parseEnabledLogic } from '../enabled-logic';
import { createStatusBarMessage } from './StatusBarMessage';
import { ConfigPopover } from './popover/ConfigPopover';
import ConfigWarning from './ConfigWarning';
import {
  CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  CONFIGURATION_LOCKS_REDUCER_ATOM,
  CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
} from '../../../../../function/configuration/derived-state';
import Logger from '../../../../../util/scripts/logging';
import { createSpecifiedStyleIfSpecifiedAndTouched } from './specified/SpecifiedStyle';
import RadioGroup, { RadioOption } from '../../../../general/radio-group';

const LOGGER = new Logger('CreateRadioGroup.tsx');

function CreateRadioGroup(args: {
  spec: RadioGroupDisplayConfigElement;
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

  const { spec, disabled, className } = args;
  const tableCell = useContext(ConfigTableCellContext);
  const warnings = useAtomValue(CONFIGURATION_WARNINGS_REDUCER_ATOM);
  const { url, text, enabled } = spec;
  const { contents } = spec;
  const { choices } = contents as ChoiceContents;
  let { [url]: value } = configuration;
  const { [url]: defaultValue } = configurationDefaults;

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
  const isEnabled = parseEnabledLogic(
    enabled,
    configuration,
    configurationDefaults,
  );

  // const hasWarning = configurationWarnings[url] !== undefined;
  const defaultChoice = choices[0];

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

  const isInherited =
    !!tableCell && !!spec.inheritFrom && value === spec.inheritFrom.value;
  let selectedValue =
    value === undefined ? defaultChoice.name : (value as string);
  if (isInherited) {
    selectedValue = (configuration[spec.inheritFrom!.url] ??
      configurationDefaults[spec.inheritFrom!.url]) as string;
  }
  // Presentation describes an automatic value without changing stored settings.
  const presentation = tableCell
    ? spec.valuePresentation?.[selectedValue]
    : undefined;
  if (presentation?.choice) selectedValue = presentation.choice;

  // eslint-disable-next-line func-style
  const onRadioClick = (newValue: string) => {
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

  const columns = tableCell?.choices || choices;
  const options: RadioOption[] = columns.map((columnChoice) => {
    const choice = choices.find((item) => item.name === columnChoice.name);
    const cellLabel = tableCell && `${tableCell.label}: ${columnChoice.text}`;
    return {
      value: columnChoice.name,
      label: cellLabel || choice?.text,
      labelHidden: !!tableCell,
      title: [cellLabel, spec.tooltip].filter(Boolean).join('\n') || undefined,
      unavailable: !choice,
    };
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
    <Form.Group
      className={`d-flex align-items-baseline lh-sm config-number-group my-1 ui-element ${(spec.style || { className: '' }).className} ${className} ${specifiedStyle}`}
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
      {warnings[url] && (
        <ConfigWarning text={warnings[url].text} level={warnings[url].level} />
      )}
      {!tableCell && <p>{text}</p>}
      <RadioGroup
        variant="sword"
        name={url}
        label={tableCell?.label || text}
        className={`${isDisabled ? 'disabled' : ''} ${tableCell ? 'config-table-radios' : ''}`}
        style={
          tableCell
            ? {
                gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
              }
            : undefined
        }
        value={selectedValue}
        options={options}
        onSelect={onRadioClick}
        // Clicking the already-selected inherited value makes it explicit too.
        onReselect={
          isInherited || presentation?.choice ? onRadioClick : undefined
        }
        disabled={isDisabled}
        after={
          presentation?.text && (
            <span className="config-table-value-note">{presentation.text}</span>
          )
        }
      />
    </Form.Group>
  );
}

export default CreateRadioGroup;
