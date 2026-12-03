import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { FamilyChooser } from './family-chooser';
import { Extension } from '../../../../config/ucp/common';

const member = (name: string, displayName: string) =>
  ({
    name,
    version: '1.0.0',
    definition: { name, version: '1.0.0', 'display-name': displayName },
  }) as unknown as Extension;
const BARE = member('Bare', 'Bare AI');
const APPLIED = member('Applied', 'Applied AI');

const meta = {
  title: 'Radio/Family chooser',
  component: FamilyChooser,
  args: {
    conflicts: [{ family: 'ai', members: [BARE, APPLIED] }],
    onChange: fn(),
  },
} satisfies Meta<typeof FamilyChooser>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OneFamily: Story = {
  play: async ({ args, canvasElement }) => {
    const family = within(
      await within(canvasElement).findByRole('group', { name: 'Family: ai' }),
    );
    const [bare, applied] = family.getAllByRole('radio') as HTMLInputElement[];
    await expect(bare.checked || applied.checked).toBe(false);
    await expect(bare.name).toBe(applied.name);
    await expect(bare.name).toMatch(/-ai$/);
    await expect([bare.id, applied.id]).toEqual([
      `${bare.name}-Bare`,
      `${bare.name}-Applied`,
    ]);
    await userEvent.click(family.getByLabelText('Applied AI (1.0.0)'));
    await expect(applied).toBeChecked();
    await expect(args.onChange).toHaveBeenCalledOnce();
    await expect(args.onChange).toHaveBeenCalledWith('ai', 'Applied');
  },
};

export const SharedMember: Story = {
  args: {
    conflicts: [
      { family: 'ai', members: [BARE, APPLIED] },
      { family: 'other', members: [APPLIED, BARE] },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const ai = within(await canvas.findByRole('group', { name: 'Family: ai' }));
    const other = within(canvas.getByRole('group', { name: 'Family: other' }));
    await expect(ai.getAllByRole('radio')[0].getAttribute('name')).not.toBe(
      other.getAllByRole('radio')[0].getAttribute('name'),
    );
    await userEvent.click(ai.getByLabelText('Applied AI (1.0.0)'));
    await userEvent.click(other.getByLabelText('Bare AI (1.0.0)'));
    await expect(ai.getByLabelText('Applied AI (1.0.0)')).toBeChecked();
    await expect(other.getByLabelText('Bare AI (1.0.0)')).toBeChecked();
    await expect(args.onChange).toHaveBeenNthCalledWith(1, 'ai', 'Applied');
    await expect(args.onChange).toHaveBeenNthCalledWith(2, 'other', 'Bare');
  },
};

export const RTL: Story = {
  globals: { language: 'fa', direction: 'rtl' },
  play: async ({ canvasElement }) => {
    const family = await within(canvasElement).findByRole('group', {
      name: 'خانواده: ai',
    });
    await expect(family.closest('[dir]')).toHaveAttribute('dir', 'rtl');
  },
};
