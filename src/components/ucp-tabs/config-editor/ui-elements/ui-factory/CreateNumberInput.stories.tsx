import './config-table.css';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, within } from 'storybook/test';
import CreateNumberInput from './CreateNumberInput';
import ConfigTableCellContext from './ConfigTableCellContext';
import { NumberInputDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting } from '../../../../../testing/stories';

const URL = 'Archer.count';
const SPEC = {
  name: 'Archer-count',
  display: 'Number',
  text: 'Count',
  url: URL,
  contents: { value: 5, min: 0, max: 1000 },
} as unknown as NumberInputDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Slider/NumberInput',
  component: CreateNumberInput,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateNumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Writes: Story = {
  play: async ({ canvasElement, loaded }) => {
    const input = within(canvasElement).getByRole('spinbutton', {
      name: 'Count',
    });
    await expect(input).toHaveValue(5);
    fireEvent.change(input, { target: { value: '12' } });
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: 12,
      full: 12,
      touched: true,
    });
  },
};

export const TableCell: Story = {
  args: { className: 'config-table-control' },
  decorators: [
    (Story) => (
      <ConfigTableCellContext.Provider value={{ label: 'Archer: Count' }}>
        <Story />
      </ConfigTableCellContext.Provider>
    ),
  ],
  play: async ({ canvasElement, loaded }) => {
    const input = within(canvasElement).getByRole('spinbutton', {
      name: 'Archer: Count',
    });
    fireEvent.change(input, { target: { value: '8' } });
    await expect(storedSetting(loaded.store, URL).user).toBe(8);
  },
};

export const Locked: Story = {
  parameters: {
    configuration: {
      defined: DEFINED,
      locks: { [URL]: { lockedBy: 'Preset', lockedValue: 7 } },
    },
  },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('spinbutton');
    await expect(input).toHaveValue(7);
    await expect(input).toBeDisabled();
  },
};

/** Known bug: clearing the field saves `NaN`. */
export const KnownBugEmptyWritesNaN: Story = {
  tags: ['known-bug'],
  play: async ({ canvasElement, loaded }) => {
    fireEvent.change(within(canvasElement).getByRole('spinbutton'), {
      target: { value: '' },
    });
    await expect(storedSetting(loaded.store, URL).user).toBeNaN();
  },
};
