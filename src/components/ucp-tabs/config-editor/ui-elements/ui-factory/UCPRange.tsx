import { InputHTMLAttributes, useState } from 'react';
import { Form } from 'react-bootstrap';

type RangeEvents = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'onMouseUp' | 'onTouchEnd' | 'onKeyUp'
>;

/** UCP slider row: endpoints, ornamented range and an exact number field. */
function UCPRange(args: {
  url: string;
  min: number;
  max: number;
  step: number;
  /** Multiplier from option units to range units. */
  factor: number;
  /** Current value in range units. */
  value: number;
  title: string;
  disabled: boolean;
  rangeEvents: RangeEvents;
  /** A typed value in option units, within min and max and on a step. */
  onNumber: (input: number) => void;
}) {
  const {
    url,
    min,
    max,
    step,
    factor,
    value,
    title,
    disabled,
    rangeEvents,
    onNumber,
  } = args;
  // the typed text, until it is committed on Enter or blur
  const [draft, setDraft] = useState<string>();
  const commitNumber = (input: HTMLInputElement) => {
    if (draft === undefined) return;
    setDraft(undefined);
    if (input.value !== '' && input.validity.valid)
      onNumber(input.valueAsNumber);
  };
  return (
    <div className="row">
      <div className="col-auto">
        <Form.Label>{min}</Form.Label>
      </div>
      <div className="col col-6">
        <Form.Range
          bsPrefix="ucp-slider"
          className="ucp-slider"
          min={min * factor}
          max={max * factor}
          step={step * factor}
          id={`${url}-slider`}
          value={value}
          disabled={disabled}
          // eslint-disable-next-line react/jsx-props-no-spreading
          {...rangeEvents}
        />
      </div>
      <div className="col-auto">
        <Form.Label>{max}</Form.Label>
      </div>
      <div className="col-2">
        <Form.Control
          className="text-light fs-7 lh-1 text-end"
          style={{ backgroundColor: '#ab712d' }}
          type="number"
          min={min}
          max={max}
          step={step}
          id={`${url}-input`}
          data-bs-toggle="tooltip"
          data-bs-placement="top"
          title={title}
          value={draft ?? value / factor}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={(event) =>
            commitNumber(event.currentTarget as HTMLInputElement)
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter')
              commitNumber(event.currentTarget as HTMLInputElement);
          }}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

export default UCPRange;
