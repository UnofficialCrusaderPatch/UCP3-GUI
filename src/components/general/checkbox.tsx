/* eslint-disable react/require-default-props */
import { ReactNode } from 'react';

/** A checkbox and its label. sword: div > input + label; caption: label > input + span. */
function Checkbox(props: {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  variant: 'sword' | 'caption';
  /** On the outer element: the div (sword) or the label (caption). */
  className?: string;
  inputClassName?: string;
  /** sword only. */
  labelClassName?: string;
  /** On the label. */
  title?: string;
}) {
  const {
    id,
    label,
    checked,
    onChange,
    disabled,
    variant,
    className,
    inputClassName,
    labelClassName,
    title,
  } = props;
  const input = (
    <input
      type="checkbox"
      id={id}
      className={inputClassName}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
  if (variant === 'caption')
    return (
      <label className={className} title={title} htmlFor={id}>
        {input}
        <span>{label}</span>
      </label>
    );
  return (
    <div className={className}>
      {input}
      <label className={labelClassName} title={title} htmlFor={id}>
        {label}
      </label>
    </div>
  );
}

export default Checkbox;
