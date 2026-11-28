import { ChangeEventHandler, InputHTMLAttributes } from 'react';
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
  onNumberChange: ChangeEventHandler<HTMLInputElement>;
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
    onNumberChange,
  } = args;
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
          value={value / factor}
          onChange={onNumberChange}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

export default UCPRange;
