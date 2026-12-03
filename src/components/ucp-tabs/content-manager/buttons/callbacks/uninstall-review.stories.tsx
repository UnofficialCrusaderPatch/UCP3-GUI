import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { ModalWindow } from '../../../../modals/abstract-modal';
import { confirmUninstall } from './uninstall-review';
import { Extension } from '../../../../../config/ucp/common';
import { UninstallPlan } from '../../../../../function/extensions/dependency-management/uninstall';
import {
  checkboxMarkup,
  storyIsDefaultStore,
  modalClosed,
} from '../../../../../testing/stories';

const extension = (name: string) =>
  ({
    name,
    version: '1.0.0',
    definition: { 'display-name': name },
  }) as unknown as Extension;
const PLAN: UninstallPlan = {
  selected: [extension('Applied AI')],
  dependents: [],
  unused: [],
  errors: [],
};
const CLEANUP: UninstallPlan = { ...PLAN, unused: [extension('AI Library')] };

const meta = {
  title: 'Checkbox/Uninstall review dialog',
  component: ModalWindow,
  beforeEach: storyIsDefaultStore,
} satisfies Meta<typeof ModalWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

async function review() {
  const result = confirmUninstall(PLAN, CLEANUP, () => true);
  const dialog = within(await screen.findByRole('dialog'));
  await dialog.findByRole('button', { name: 'Uninstall' });
  const box = dialog.getByRole('checkbox', {
    name: 'Remove unused dependencies too',
  });
  return { result, dialog, box };
}

export const KeepsDependencies: Story = {
  play: async () => {
    const { result, dialog, box } = await review();
    await expect(checkboxMarkup(box)).toBe(
      `label.discovery-sword[for] > input#${box.id} + span`,
    );
    await expect(box).not.toBeChecked();
    await expect(dialog.queryByText(/AI Library/)).toBeNull();
    await userEvent.click(dialog.getByRole('button', { name: 'Uninstall' }));
    await expect(result).resolves.toBe(PLAN);
    await modalClosed();
  },
};

export const RemovesUnusedDependencies: Story = {
  play: async () => {
    const { result, dialog, box } = await review();
    await userEvent.click(box);
    await expect(dialog.getByText(/AI Library/)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Uninstall' }));
    await expect(result).resolves.toBe(CLEANUP);
    await modalClosed();
  },
};
