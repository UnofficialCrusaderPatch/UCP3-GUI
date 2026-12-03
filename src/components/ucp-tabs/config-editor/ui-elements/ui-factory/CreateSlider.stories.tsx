import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import CreateSlider from './CreateSlider';
import { SliderDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting } from '../../../../../testing/stories';

const URL = 'economy.rate';
const SPEC = {
  name: 'economy-rate',
  display: 'Slider',
  text: 'Rate',
  url: URL,
  contents: { value: 1, min: 0, max: 3, step: 0.5 },
} as unknown as SliderDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Slider/Slider',
  component: CreateSlider,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

function controls(canvasElement: HTMLElement) {
  return {
    range: canvasElement.querySelector<HTMLInputElement>('input[type=range]')!,
    number: within(canvasElement).getByRole('spinbutton') as HTMLInputElement,
  };
}

export const RangeCommits: Story = {
  play: async ({ canvasElement, loaded }) => {
    const { range, number } = controls(canvasElement);
    const moveTo = (value: string) =>
      fireEvent.change(range, { target: { value } });
    const saved = () => storedSetting(loaded.store, URL);
    await expect(range).toHaveValue('2');
    moveTo('4');
    await expect(number).toHaveValue(2);
    await expect(saved().touched).toBeUndefined();
    fireEvent.mouseUp(range);
    await expect(saved()).toMatchObject({ user: 2, full: 2, touched: true });
    moveTo('5');
    fireEvent.touchEnd(range);
    await expect(saved().user).toBe(2.5);
    moveTo('6');
    fireEvent.keyUp(range, { key: 'ArrowRight' });
    await expect(saved().user).toBe(3);
  },
};

export const TypedDraft: Story = {
  play: async ({ canvasElement, loaded }) => {
    const { range, number } = controls(canvasElement);
    await userEvent.clear(number);
    await userEvent.type(number, '1.5');
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
    await userEvent.keyboard('{Enter}');
    await expect(storedSetting(loaded.store, URL).user).toBe(1.5);
    await waitFor(() => expect(range).toHaveValue('3'));
    await userEvent.clear(number);
    await userEvent.type(number, '2.5');
    await expect(storedSetting(loaded.store, URL).user).toBe(1.5);
    number.blur();
    await expect(storedSetting(loaded.store, URL).user).toBe(2.5);
    await userEvent.clear(number);
    await userEvent.type(number, '9');
    number.blur();
    await expect(storedSetting(loaded.store, URL).user).toBe(2.5);
  },
};

export const Locked: Story = {
  parameters: {
    configuration: {
      defined: DEFINED,
      locks: { [URL]: { lockedBy: 'Preset', lockedValue: 2 } },
    },
  },
  play: async ({ canvasElement }) => {
    const { range, number } = controls(canvasElement);
    await expect(range).toHaveValue('4');
    await expect(range).toBeDisabled();
    await expect(number).toBeDisabled();
  },
};
