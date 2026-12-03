import './modals.css';

import { useState } from 'react';
import { AbstractModalWindowProperties, registerModal } from './abstract-modal';
import ModalFrame from './modal-frame';

export interface OkModalWindowProperties
  extends Omit<AbstractModalWindowProperties<void, void>, 'handleClose'> {}

const DEFAULT_OK_MODAL_PROPERTIES: AbstractModalWindowProperties<void, void> = {
  handleAction: () => {},
  handleClose: () => {},
};

function ModalOk(props: OkModalWindowProperties) {
  const { handleAction, title, message, ok, alternativeMessageSource } = props;

  const [show, setShow] = useState(true);

  const internalHandleAction = () => {
    setShow(false);
    handleAction();
  };

  const { style } = props;

  let extraClassInfo = '';
  if (style !== undefined) {
    if (style.wide) {
      extraClassInfo = 'wide';
    }
  }

  return (
    <ModalFrame
      bsPrefix="modal ucp-modal"
      show={show}
      onHide={internalHandleAction}
      className={`text-dark ${extraClassInfo}`}
      titleClassName="h5"
      bodyClassName="fs-8"
      title={title}
      message={message}
      alternativeMessageSource={alternativeMessageSource}
      buttons={[
        {
          variant: 'primary',
          message: ok !== undefined ? ok : 'ok',
          onClick: internalHandleAction,
        },
      ]}
    />
  );
}

export async function showModalOk(spec: Partial<OkModalWindowProperties>) {
  const fullSpec: AbstractModalWindowProperties<void, void> = {
    ...DEFAULT_OK_MODAL_PROPERTIES,
    ...spec,
  };

  return registerModal<void, void, AbstractModalWindowProperties<void, void>>(
    ModalOk,
    fullSpec,
  );
}
