import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, within } from 'storybook/test';
import CreateUCP2Switch from './CreateUCP2Switch';
import { UCP2SwitchDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting, checkboxMarkup } from '../../../../../testing/stories';

const URL = 'troops.enabled';
const COUNT = 'troops.count';
const SPEC = {
  name: 'troop-settings',
  display: 'UCP2Switch',
  header: 'Troop settings',
  text: 'Extra troops at the start',
  url: URL,
  contents: { value: false },
  children: [
    {
      name: 'troop-count',
      display: 'Number',
      text: 'Count',
      url: COUNT,
      contents: { value: 5, min: 0, max: 100 },
    },
  ],
} as unknown as UCP2SwitchDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Checkbox/UCP2Switch',
  component: CreateUCP2Switch,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateUCP2Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

function controls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  return {
    toggle: canvas.getByRole('checkbox', {
      name: 'Troop settings',
    }) as HTMLInputElement,
    expand: canvas.getByRole('button', { name: 'Troop settings' }),
    count: canvas.getByRole('spinbutton') as HTMLInputElement,
  };
}

export const ChildrenCollapsed: Story = {
  play: async ({ canvasElement, loaded }) => {
    const { toggle, expand, count } = controls(canvasElement);
    await expect(checkboxMarkup(toggle)).toBe(
      `div.sword-checkbox.ucp2-switch > input#${URL}.me-2 + label.fs-6[for]`,
    );
    await expect(toggle).not.toBeChecked();
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expect(count).toBeDisabled();
    await userEvent.click(toggle);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: true,
      full: true,
      touched: true,
    });
    await expect(expand).toHaveAttribute('aria-expanded', 'true');
    await expect(count).toBeEnabled();
  },
};

export const ChildrenExpanded: Story = {
  parameters: { configuration: { defined: DEFINED, user: { [URL]: true } } },
  play: async ({ canvasElement, loaded }) => {
    const { toggle, expand, count } = controls(canvasElement);
    await expect(expand).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(count, { target: { value: '9' } });
    await expect(storedSetting(loaded.store, COUNT).user).toBe(9);
    await userEvent.click(expand);
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    await expect(storedSetting(loaded.store, URL).user).toBe(false);
    await expect(count).toBeDisabled();
    await expect(storedSetting(loaded.store, COUNT).user).toBe(9);
  },
};

export const ParentLock: Story = {
  parameters: {
    configuration: {
      defined: DEFINED,
      locks: { [URL]: { lockedBy: 'Preset', lockedValue: true } },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    const { toggle, expand, count } = controls(canvasElement);
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeDisabled();
    await expect(expand).toHaveAttribute('aria-expanded', 'true');
    await expect(count).toBeDisabled();
    await userEvent.click(toggle);
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
  },
};
