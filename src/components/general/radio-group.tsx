/* eslint-disable react/require-default-props */
import { CSSProperties, ReactNode, useId } from 'react';

export type RadioOption = {
  value: string;
  label: ReactNode;
  /** The label is read by assistive technology only. */
  labelHidden?: boolean;
  description?: ReactNode;
  title?: string;
  /** Renders '—' in place of the input. */
  unavailable?: boolean;
  /** Content after the choice, such as the choice's own slider. */
  slot?: (state: { active: boolean; disabled: boolean }) => ReactNode;
};

/** Radio inputs that share one `name`, so the browser groups them and arrow keys move the choice. */
function RadioGroup(props: {
  /** Defaults to a generated name. */
  name?: string;
  /** Inputs get the id `${idPrefix}-radio-${value}`. Defaults to the name. */
  idPrefix?: string;
  /** Accessible group name. A fieldset is named by its legend instead. */
  label?: string;
  as?: 'div' | 'fieldset';
  /** Rendered before the options. */
  legend?: ReactNode;
  /** '' or undefined selects nothing. */
  value: string | undefined;
  options: RadioOption[];
  onSelect: (value: string) => void;
  /** Called when the checked option is clicked again. */
  onReselect?: (value: string) => void;
  disabled?: boolean;
  /** sword: div.form-check.sword-checkbox > input + label; caption: label > input + span. */
  variant: 'sword' | 'caption';
  captionClass?: string;
  className?: string;
  style?: CSSProperties;
  after?: ReactNode;
}) {
  const generatedName = useId();
  const {
    name = generatedName,
    idPrefix = name,
    label,
    as: Wrapper = 'div',
    legend,
    value,
    options,
    onSelect,
    onReselect,
    disabled = false,
    variant,
    captionClass,
    className,
    style,
    after,
  } = props;
  const sword = variant === 'sword';
  return (
    <Wrapper
      role={Wrapper === 'div' ? 'radiogroup' : undefined}
      aria-label={Wrapper === 'div' ? label : undefined}
      className={className}
      style={style}
    >
      {legend}
      {options.map((option) => {
        if (option.unavailable)
          return (
            <span
              key={option.value}
              className="config-table-unavailable"
              aria-hidden="true"
            >
              —
            </span>
          );
        const id = `${idPrefix}-radio-${option.value}`;
        const checked = option.value === value;
        const input = (
          <input
            type="radio"
            id={id}
            name={name}
            value={option.value}
            className={sword ? 'form-check-input' : undefined}
            title={sword ? option.title : undefined}
            disabled={disabled}
            checked={checked}
            onChange={() => onSelect(option.value)}
            onClick={() => {
              if (checked) onReselect?.(option.value);
            }}
          />
        );
        if (!sword)
          return (
            <label
              key={option.value}
              className={captionClass}
              title={option.title}
              htmlFor={id}
            >
              {input}
              <span>{option.label}</span>
            </label>
          );
        const choice = (
          <>
            {input}
            <label className="form-check-label" htmlFor={id}>
              {option.labelHidden ? (
                <span className="visually-hidden">{option.label}</span>
              ) : (
                option.label
              )}
            </label>
          </>
        );
        return (
          <div key={option.value} className="form-check sword-checkbox">
            {option.slot ? <div>{choice}</div> : choice}
            {option.description !== undefined && (
              <div className="fs-8">{option.description}</div>
            )}
            {option.slot?.({ active: checked, disabled })}
          </div>
        );
      })}
      {after}
    </Wrapper>
  );
}

export default RadioGroup;
