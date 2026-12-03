/* eslint-disable react/require-default-props */
import { Modal, Button } from 'react-bootstrap';
import { ReactNode } from 'react';
import {
  MessageResolverAtom,
  MessageType,
} from '../../localization/localization';
import Message from '../general/message';

/** A dialog that Escape and the backdrop cannot close: title, message, extra body content and footer buttons. */
function ModalFrame(props: {
  show: boolean;
  onHide: () => void;
  title?: MessageType;
  message?: MessageType;
  alternativeMessageSource?: MessageResolverAtom;
  buttons: { variant: string; message: MessageType; onClick: () => void }[];
  bsPrefix?: string;
  className: string;
  titleClassName?: string;
  bodyClassName?: string;
  children?: ReactNode;
}) {
  const {
    show,
    onHide,
    title,
    message,
    alternativeMessageSource,
    buttons,
    bsPrefix,
    className,
    titleClassName,
    bodyClassName,
    children,
  } = props;
  return (
    <Modal
      bsPrefix={bsPrefix}
      show={show}
      onHide={onHide}
      className={className}
      style={{ whiteSpace: 'pre-line' }}
      backdrop="static"
      keyboard={false}
    >
      <Modal.Header>
        <Modal.Title className={titleClassName}>
          <Message
            message={title}
            alternativeSource={alternativeMessageSource}
          />
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className={bodyClassName}>
        <Message
          message={message}
          alternativeSource={alternativeMessageSource}
        />
        {children}
      </Modal.Body>
      <Modal.Footer>
        {buttons.map((button) => (
          <Button
            key={button.variant}
            variant={button.variant}
            onClick={button.onClick}
          >
            <Message
              message={button.message}
              alternativeSource={alternativeMessageSource}
            />
          </Button>
        ))}
      </Modal.Footer>
    </Modal>
  );
}

export default ModalFrame;
