import { useMemo } from 'react';

import { atom, useAtom, useAtomValue } from 'jotai';

import {
  NumberContents,
  DisplayConfigElement,
  UCP2SliderDisplayConfigElement,
} from '../../../../../config/ucp/common';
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
import UCPRange from './UCPRange';
import UCP2Frame from './UCP2Frame';

const LOGGER = new Logger('CreateUCP2Slider.tsx');

export type UCP2SliderValue = { enabled: boolean; sliderValue: number };

function CreateUCP2Slider(args: {
  spec: UCP2SliderDisplayConfigElement;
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
  const { min, max, step } = contents as NumberContents;
  let { [url]: value } = configuration as {
    [url: string]: UCP2SliderValue;
  };
  const { [url]: defaultValue } = configurationDefaults as {
    [url: string]: UCP2SliderValue;
  };
  const isEnabled = parseEnabledLogic(
    enabled,
    configuration,
    configurationDefaults,
  );
  const fullToolTip = formatToolTip(tooltip, url);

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

  // eslint-disable-next-line no-nested-ternary
  const factor = 1 / (step === undefined ? 1 : step === 0 ? 1 : step);

  const v =
    value.sliderValue === undefined
      ? 0
      : (value.sliderValue as number) * factor;
  const localValueAtom = useMemo(() => atom(v), [v]);

  const [localValue, setLocalValue] = useAtom(localValueAtom);

  const save = (sliderValue: number) => write({ ...value, sliderValue });

  return (
    <UCP2Frame
      spec={spec}
      className="sword-checkbox"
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
        <label className="form-check-label" htmlFor={`${url}-slider`}>
          {!hasHeader && header}
          {text}
        </label>
      </div>
      <UCPRange
        url={url}
        min={min}
        max={max}
        step={step}
        factor={factor}
        value={localValue}
        title={fullToolTip}
        disabled={
          !isEnabled ||
          disabled ||
          !value.enabled ||
          configurationLocks[url] !== undefined
        }
        rangeEvents={{
          onMouseUp: () => save(localValue / factor),
          onChange: (event) => {
            const newLocalValue = parseFloat(event.target.value);
            setLocalValue(newLocalValue);
          },
        }}
        onNumber={save}
      />
    </UCP2Frame>
  );
}

export default CreateUCP2Slider;
