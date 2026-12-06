/* eslint-disable react/require-default-props */
import { ReactNode, useState } from 'react';
import { AbstractModalWindowProperties, registerModal } from './abstract-modal';
import { MessageType } from '../../localization/localization';
import ModalFrame from './modal-frame';

export interface OkCancelModalWindowProperties
  extends AbstractModalWindowProperties<boolean, boolean> {
  cancel?: MessageType;
  children?: ReactNode;
  /** OK does nothing while this returns false, e.g. until a required choice is made. */
  confirmable?: () => boolean;
  /** The launcher's frame and buttons instead of a plain dialog. */
  textured?: boolean;
}

const DEFAULT_OK_CANCEL_MODAL_PROPERTIES: OkCancelModalWindowProperties = {
  handleAction: () => {},
  handleClose: () => {},
};

function ModalOkCancel(props: OkCancelModalWindowProperties) {
  const {
    handleClose,
    handleAction,
    title,
    message,
    ok,
    cancel,
    alternativeMessageSource,
    children,
    confirmable,
    textured,
  } = props;

  const [show, setShow] = useState(true);

  const internalHandleAction = () => {
    if (confirmable && !confirmable()) return;
    setShow(false);
    handleAction(true);
  };

  const internalHandleClose = () => {
    setShow(false);
    handleClose(false);
  };

  return (
    <ModalFrame
      show={show}
      onHide={internalHandleClose}
      className={textured ? 'ucp-modal' : 'text-dark'}
      textured={textured}
      title={title}
      message={message}
      alternativeMessageSource={alternativeMessageSource}
      buttons={[
        {
          variant: 'secondary',
          message: cancel !== undefined ? cancel : 'cancel',
          onClick: internalHandleClose,
        },
        {
          variant: 'primary',
          message: ok !== undefined ? ok : 'ok',
          onClick: internalHandleAction,
        },
      ]}
    >
      {children}
    </ModalFrame>
  );
}

export async function showModalOkCancel(
  spec: Partial<OkCancelModalWindowProperties>,
) {
  const fullSpec: OkCancelModalWindowProperties = {
    ...DEFAULT_OK_CANCEL_MODAL_PROPERTIES,
    ...spec,
  };

  return registerModal<boolean, boolean, OkCancelModalWindowProperties>(
    ModalOkCancel,
    fullSpec,
  );
}
