import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import CreateChoice from './CreateChoice';
import { ChoiceDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting } from '../../../../../testing/stories';

const URL = 'Archer.role';
const SPEC = {
  name: 'Archer-role',
  display: 'Choice',
  text: 'Role',
  url: URL,
  contents: {
    value: 'ranged',
    choices: [
      { name: 'ranged', text: 'Ranged' },
      { name: 'melee', text: 'Melee' },
    ],
  },
} as unknown as ChoiceDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Input/Choice',
  component: CreateChoice,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

const select = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('combobox', { name: 'Role' });

export const Writes: Story = {
  play: async ({ canvasElement, loaded }) => {
    await expect(select(canvasElement)).toHaveValue('ranged');
    await userEvent.selectOptions(select(canvasElement), 'Melee');
    await expect(select(canvasElement)).toHaveValue('melee');
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: 'melee',
      full: 'melee',
      touched: true,
    });
  },
};
