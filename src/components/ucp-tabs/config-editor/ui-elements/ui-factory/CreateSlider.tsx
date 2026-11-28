import 'components/ucp-tabs/config-editor/ui-elements/ui-factory/specified/specified.css';

import { useEffect, useRef, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  NumberContents,
  SliderDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import {
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../../../../../function/configuration/state';
import { parseEnabledLogic } from '../enabled-logic';
import { createStatusBarMessage } from './StatusBarMessage';
import { ConfigPopover } from './popover/ConfigPopover';
import {
  CONFIGURATION_DEFAULTS_REDUCER_ATOM,
  CONFIGURATION_LOCKS_REDUCER_ATOM,
  CONFIGURATION_SUGGESTIONS_REDUCER_ATOM,
} from '../../../../../function/configuration/derived-state';
import Logger from '../../../../../util/scripts/logging';
import { createSpecifiedStyleIfSpecifiedAndTouched } from './specified/SpecifiedStyle';
import { formatToolTip } from '../tooltips';
import UCPRange from './UCPRange';

const LOGGER = new Logger('CreateSlider.tsx');

type SliderValue = number | { enabled?: boolean; sliderValue: number };

function CreateSlider(args: {
  spec: SliderDisplayConfigElement;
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
  const { url, text, tooltip, enabled } = spec;
  const { contents } = spec;
  const { min, max, step } = contents as NumberContents;
  const declaredValue = contents.value as SliderValue;
  let { [url]: value } = configuration as {
    [url: string]: SliderValue | undefined;
  };
  const { [url]: defaultValue } = configurationDefaults as {
    [url: string]: SliderValue | undefined;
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
  const isEnabled = parseEnabledLogic(
    enabled,
    configuration,
    configurationDefaults,
  );

  // const hasWarning = configurationWarnings[url] !== undefined;

  // eslint-disable-next-line no-nested-ternary
  const factor = 1 / (step === undefined ? 1 : step === 0 ? 1 : step);
  const currentSliderValue =
    typeof value === 'number' ? value : value.sliderValue;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const [localValue, setLocalValue] = useState(
    currentSliderValue === undefined ? 0 : currentSliderValue * factor,
  );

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

  const [showPopover, setShowPopover] = useState(false);
  const ref = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    setLocalValue(
      currentSliderValue === undefined ? 0 : currentSliderValue * factor,
    );
    moved.current = false;
  }, [currentSliderValue, factor]);

  const configurationTouched = useAtomValue(CONFIGURATION_TOUCHED_REDUCER_ATOM);
  const userConfiguration = useAtomValue(CONFIGURATION_USER_REDUCER_ATOM);
  const specifiedStyle = createSpecifiedStyleIfSpecifiedAndTouched(
    userConfiguration,
    configurationTouched,
    url,
  );

  const save = (input: number) => {
    moved.current = false;
    const sliderValue = input / factor;
    if (sliderValue === currentSliderValue) return;
    const updatedConfiguration = {
      [url]:
        typeof declaredValue === 'number'
          ? sliderValue
          : {
              ...(typeof value === 'number' ? declaredValue : value),
              sliderValue,
            },
    };
    setUserConfiguration({
      type: 'set-multiple',
      value: updatedConfiguration,
    });
    setConfiguration({
      type: 'set-multiple',
      value: updatedConfiguration,
    });
    setConfigurationTouched({
      type: 'set-multiple',
      value: Object.fromEntries([[url, true]]),
    });
  };

  const commit = () => {
    if (moved.current) save(localValue);
  };

  return (
    <div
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
      className={`ui-element ${(spec.style || {}).className} ${specifiedStyle}`}
      style={(spec.style || {}).css}
    >
      <ConfigPopover show={showPopover} url={url} theRef={ref} />
      {text && (
        <div>
          <label className="form-check-label" htmlFor={`${url}-slider`}>
            {text}
          </label>
        </div>
      )}
      <UCPRange
        url={url}
        min={min}
        max={max}
        step={step}
        factor={factor}
        value={localValue}
        title={formatToolTip(tooltip, url)}
        disabled={isDisabled}
        rangeEvents={{
          onChange: (event) => {
            setLocalValue(parseInt(event.target.value, 10));
            moved.current = true;
          },
          onMouseUp: commit,
          onTouchEnd: commit,
          onKeyUp: commit,
        }}
        onNumberChange={(event) => {
          const input = parseFloat(event.target.value);
          if (!Number.isNaN(input)) save(input * factor);
        }}
      />
    </div>
  );
}

export default CreateSlider;
