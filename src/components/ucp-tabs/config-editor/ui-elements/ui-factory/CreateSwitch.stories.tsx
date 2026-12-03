import './config-table.css';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import CreateSwitch from './CreateSwitch';
import ConfigTableCellContext from './ConfigTableCellContext';
import { SwitchDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting, checkboxMarkup } from '../../../../../testing/stories';

const URL = 'Archer.digging';
const SPEC = {
  name: 'Archer-digging',
  display: 'Switch',
  text: 'Can dig',
  tooltip: 'Digs moats',
  url: URL,
  contents: { value: false },
} as unknown as SwitchDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Checkbox/Switch',
  component: CreateSwitch,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

const toggle = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('checkbox', {
    name: 'Can dig',
  }) as HTMLInputElement;

export const Off: Story = {
  play: async ({ canvasElement, loaded }) => {
    const input = toggle(canvasElement);
    await expect(checkboxMarkup(input)).toBe(
      `div.ps-0.form-check.form-switch > input#${URL}-switch.form-check-input + label.form-check-label[for]`,
    );
    await expect(input).not.toBeChecked();
    await expect(within(canvasElement).getByText('Can dig')).toHaveAttribute(
      'title',
      `Digs moats\n\nurl:${URL}`,
    );
    await userEvent.click(input);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: true,
      full: true,
      touched: true,
    });
  },
};

export const On: Story = {
  parameters: { configuration: { defined: DEFINED, user: { [URL]: true } } },
  play: async ({ canvasElement, loaded }) => {
    const input = toggle(canvasElement);
    await expect(input).toBeChecked();
    input.focus();
    await userEvent.keyboard(' ');
    await expect(input).not.toBeChecked();
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: false,
      full: false,
      touched: true,
    });
  },
};

export const Locked: Story = {
  parameters: {
    configuration: {
      defined: DEFINED,
      locks: { [URL]: { lockedBy: 'Preset', lockedValue: true } },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    const input = toggle(canvasElement);
    await expect(input).toBeChecked();
    await expect(input).toBeDisabled();
    await userEvent.click(input);
    await expect(input).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
  },
};

export const TableCell: Story = {
  args: { className: 'config-table-control' },
  decorators: [
    (Story) => (
      <ConfigTableCellContext.Provider value={{ label: 'Archer: Can dig' }}>
        <Story />
      </ConfigTableCellContext.Provider>
    ),
  ],
  play: async ({ canvasElement, loaded }) => {
    const input = toggle(canvasElement);
    await expect(input.closest('.ui-element')).toHaveClass(
      'config-table-control',
    );
    await userEvent.click(input);
    await expect(storedSetting(loaded.store, URL).user).toBe(true);
  },
};
