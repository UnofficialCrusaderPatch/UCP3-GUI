import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { ModalWindow } from '../../../../modals/abstract-modal';
import { confirmOldVersionRemoval } from './remove-old-versions-dialog';
import { Extension } from '../../../../../config/ucp/common';
import { REMOVE_OLD_VERSIONS_WARN_ATOM } from '../../../../../function/gui-settings/settings';
import { getStore } from '../../../../../hooks/jotai/base';
import {
  storyIsDefaultStore,
  modalClosed,
  checkboxMarkup,
} from '../../../../../testing/stories';

const OLD = {
  name: 'Bare',
  version: '1.0.0',
  definition: { 'display-name': 'Bare AI' },
} as unknown as Extension;

const meta = {
  title: 'Checkbox/Remove old versions dialog',
  component: ModalWindow,
  beforeEach: [
    storyIsDefaultStore,
    () => {
      getStore().set(REMOVE_OLD_VERSIONS_WARN_ATOM, true);
      return () => getStore().set(REMOVE_OLD_VERSIONS_WARN_ATOM, true);
    },
  ],
} satisfies Meta<typeof ModalWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DontWarnAgain: Story = {
  play: async () => {
    const result = confirmOldVersionRemoval([OLD], false);
    const dialog = within(await screen.findByRole('dialog'));
    await dialog.findByRole('button', { name: 'Cancel' });
    await expect(dialog.getByRole('listitem')).toHaveTextContent(
      'Bare AI1.0.0',
    );
    const box = dialog.getByRole('checkbox', {
      name: "Don't show this again (to bring it back, switch the Store tab option off and on)",
    });
    await expect(checkboxMarkup(box)).toBe(
      `label.discovery-sword.discovery-option.text-wrap.flex-shrink-1[for] > input#${box.id} + span`,
    );
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await expect(getStore().get(REMOVE_OLD_VERSIONS_WARN_ATOM)).toBe(false);
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await expect(result).resolves.toBeUndefined();
    await modalClosed();
  },
};
