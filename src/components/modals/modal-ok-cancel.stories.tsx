import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent } from 'storybook/test';
import { ModalWindow } from './abstract-modal';
import { showModalOkCancel } from './modal-ok-cancel';
import { modalSlot, modalClosed } from '../../testing/stories';

const meta = {
  title: 'Dialog/modal-ok-cancel',
  component: ModalWindow,
  render: modalSlot,
} satisfies Meta<typeof ModalWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ok: Story = {
  play: async () => {
    const handleAction = fn();
    const handleClose = fn();
    const result = showModalOkCancel({
      title: 'store.removeOldVersions.title',
      handleAction,
      handleClose,
    });
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ok' }));
    await expect(result).resolves.toBe(true);
    await expect(handleAction).toHaveBeenCalledWith(true);
    await expect(handleClose).not.toHaveBeenCalled();
    await modalClosed();
  },
};

export const Cancel: Story = {
  play: async () => {
    const handleClose = fn();
    const result = showModalOkCancel({
      title: 'store.removeOldVersions.title',
      cancel: 'applied',
      handleClose,
    });
    await screen.findByRole('dialog');
    await userEvent.click(screen.getByRole('button', { name: 'Applied' }));
    await expect(result).resolves.toBe(false);
    await expect(handleClose).toHaveBeenCalledWith(false);
    await modalClosed();
  },
};

export const NotConfirmable: Story = {
  play: async () => {
    let confirmable = false;
    const handleAction = fn();
    const result = showModalOkCancel({
      title: 'store.removeOldVersions.title',
      confirmable: () => confirmable,
      handleAction,
    });
    await screen.findByRole('dialog');
    await userEvent.click(screen.getByRole('button', { name: 'Ok' }));
    await expect(screen.getByRole('dialog')).toBeInTheDocument();
    await expect(handleAction).not.toHaveBeenCalled();
    confirmable = true;
    await userEvent.click(screen.getByRole('button', { name: 'Ok' }));
    await expect(result).resolves.toBe(true);
    await modalClosed();
  },
};
