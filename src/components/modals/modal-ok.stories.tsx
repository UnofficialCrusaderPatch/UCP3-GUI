import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent } from 'storybook/test';
import { ModalWindow } from './abstract-modal';
import { showModalOk } from './modal-ok';
import { storyIsDefaultStore, modalClosed } from '../../testing/stories';

const meta = {
  title: 'Dialog/modal-ok',
  component: ModalWindow,
  beforeEach: storyIsDefaultStore,
} satisfies Meta<typeof ModalWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ok: Story = {
  play: async () => {
    const handleAction = fn();
    const result = showModalOk({
      title: 'store.removeOldVersions.title',
      message: 'content.uninstallation.selected',
      handleAction,
    });
    const ok = await screen.findByRole('button', { name: 'Ok' });
    const dialog = screen.getByRole('dialog');
    await expect(dialog).toHaveTextContent('Remove old versions');
    await expect(dialog).toHaveTextContent('Selected packages');
    await userEvent.keyboard('{Escape}');
    await expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(ok);
    await expect(result).resolves.toBeUndefined();
    await expect(handleAction).toHaveBeenCalledOnce();
    await modalClosed();
  },
};

export const Wide: Story = {
  play: async () => {
    const result = showModalOk({
      message: 'content.uninstallation.selected',
      ok: 'cancel',
      style: { wide: true },
    });
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    await expect(screen.getByRole('dialog')).toHaveClass('ucp-modal', 'wide');
    await userEvent.click(cancel);
    await result;
    await modalClosed();
  },
};
