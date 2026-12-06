/* eslint-disable react/require-default-props */
import 'components/ucp-tabs/config-editor/ui-elements/ui-factory/specified/specified.css';
import { CSSProperties, ReactNode, useRef, useState } from 'react';
import { Accordion } from 'react-bootstrap';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  UCP2RadioGroupDisplayConfigElement,
  UCP2SliderChoiceDisplayConfigElement,
  UCP2SliderDisplayConfigElement,
} from '../../../../../config/ucp/common';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import {
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../../../../../function/configuration/state';
import { SimpleMessageType } from '../../../../../localization/localization';
import { ConfigPopover } from './popover/ConfigPopover';
import { createSpecifiedStyleIfSpecifiedAndTouched } from './specified/SpecifiedStyle';
import Checkbox from '../../../../general/checkbox';

/**
 * The fold-out frame of a UCP 2 option with an `enabled` field: the enable
 * checkbox in the header if the spec has one, the Reset popover and the status
 * bar hint on hover, and the extension's style on the outer element.
 */
function UCP2Frame(props: {
  spec: (
    | UCP2RadioGroupDisplayConfigElement
    | UCP2SliderDisplayConfigElement
    | UCP2SliderChoiceDisplayConfigElement
  ) & { hasHeader?: boolean };
  /** Classes before the extension's class name. */
  className: string;
  /** Inline style under the extension's css. */
  style?: CSSProperties;
  /** Classes of the header checkbox's outer div. */
  headerClassName: string;
  enabled: boolean | undefined;
  onEnable: (enabled: boolean) => void;
  disabled: boolean;
  /** Hovering shows the popover and hint only while the option's `enabled` rule holds. */
  hoverHints: boolean | undefined;
  statusBarMessage: SimpleMessageType | undefined;
  children: ReactNode;
}) {
  const {
    spec,
    className,
    style,
    headerClassName,
    enabled,
    onEnable,
    disabled,
    hoverHints,
    statusBarMessage,
    children,
  } = props;
  const { url, header, hasHeader } = spec;
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);
  const [showPopover, setShowPopover] = useState(false);
  const ref = useRef(null);
  const specifiedStyle = createSpecifiedStyleIfSpecifiedAndTouched(
    useAtomValue(CONFIGURATION_USER_REDUCER_ATOM),
    useAtomValue(CONFIGURATION_TOUCHED_REDUCER_ATOM),
    url,
  );

  return (
    <Accordion
      bsPrefix="ucp-accordion ui-element"
      className={`${className} ${(spec.style || {}).className} ${specifiedStyle}`}
      style={{ ...style, ...(spec.style || {}).css }}
      onMouseEnter={() => {
        if (hoverHints) {
          setShowPopover(true);
          setStatusBarMessage(statusBarMessage);
        }
      }}
      onMouseLeave={() => {
        setShowPopover(false);
        setStatusBarMessage(undefined);
      }}
      ref={ref}
    >
      <ConfigPopover show={showPopover} url={url} theRef={ref} />
      <Accordion.Header
        bsPrefix="ucp-accordion-header ucp-accordion-header-left-button"
        as="div"
      >
        {hasHeader && (
          <Checkbox
            variant="sword"
            className={headerClassName}
            inputClassName="me-2"
            labelClassName="fs-6"
            id={`${url}-header`}
            label={header}
            checked={enabled ?? false}
            onChange={onEnable}
            disabled={disabled}
          />
        )}
      </Accordion.Header>
      <Accordion.Body>{children}</Accordion.Body>
    </Accordion>
  );
}

export default UCP2Frame;
