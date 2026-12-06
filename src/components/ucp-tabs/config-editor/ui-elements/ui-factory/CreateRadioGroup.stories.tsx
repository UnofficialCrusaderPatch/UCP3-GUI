import './config-table.css';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import CreateRadioGroup from './CreateRadioGroup';
import ConfigTableCellContext from './ConfigTableCellContext';
import { RadioGroupDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { storedSetting } from '../../../../../testing/stories';

const URL = 'Archer.role';
const ORIGINAL = { name: 'native', text: 'Original' };
const DIG = { name: 'dig', text: 'Dig' };
const CLIMB = { name: 'climb', text: 'Climb' };

function roleSpec(extra: object = {}) {
  return {
    name: 'Archer-role',
    display: 'RadioGroup',
    text: 'Starting role',
    tooltip: 'How the unit starts',
    url: URL,
    contents: { value: 'native', choices: [ORIGINAL, DIG] },
    ...extra,
  } as unknown as RadioGroupDisplayConfigElement;
}

const SPEC = roleSpec();
const configuration = (spec: RadioGroupDisplayConfigElement, more = {}) => ({
  defined: getConfigDefaults([spec] as never),
  ...more,
});

const meta = {
  title: 'Radio/RadioGroup',
  component: CreateRadioGroup,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: configuration(SPEC) },
} satisfies Meta<typeof CreateRadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const radios = (canvasElement: HTMLElement) =>
  within(canvasElement).getAllByRole('radio') as HTMLInputElement[];

async function expectNoWrite(
  canvasElement: HTMLElement,
  store: Parameters<typeof storedSetting>[0],
) {
  const inputs = radios(canvasElement);
  await expect(inputs.every((input) => input.disabled)).toBe(true);
  await userEvent.click(inputs.find((input) => !input.checked)!);
  await expect(storedSetting(store, URL).user).toBeUndefined();
}

const tableCell = (choices = [ORIGINAL, DIG]) => [
  (Story: () => JSX.Element) => (
    <ConfigTableCellContext.Provider
      value={{ label: 'Archer: Starting role', choices }}
    >
      <Story />
    </ConfigTableCellContext.Provider>
  ),
];

export const Default: Story = {
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('radiogroup', { name: 'Starting role' }),
    ).toBeInTheDocument();
    const [original, dig] = radios(canvasElement);
    await expect(original).toBeChecked();
    await expect(original.name).toBe(URL);
    await expect(dig.name).toBe(URL);
    await expect(dig).toHaveAttribute('title', 'How the unit starts');
    await userEvent.click(canvas.getByLabelText('Dig'));
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: 'dig',
      full: 'dig',
      touched: true,
    });
  },
};

export const Selected: Story = {
  parameters: {
    configuration: configuration(SPEC, { user: { [URL]: 'dig' } }),
  },
  play: async ({ canvasElement, loaded }) => {
    const [original, dig] = radios(canvasElement);
    await expect(dig).toBeChecked();
    dig.focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(original).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toBe('native');
    await userEvent.keyboard('{ArrowRight}');
    await expect(storedSetting(loaded.store, URL).user).toBe('dig');
    original.focus();
    await userEvent.keyboard(' ');
    await expect(storedSetting(loaded.store, URL).user).toBe('native');
  },
};

export const ParentDisabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, loaded }) =>
    expectNoWrite(canvasElement, loaded.store),
};

const PREDICATE_SPEC = roleSpec({ enabled: 'Archer.digging' });
export const PredicateDisabled: Story = {
  args: { spec: PREDICATE_SPEC },
  parameters: {
    configuration: configuration(PREDICATE_SPEC, {
      user: { 'Archer.digging': false },
    }),
  },
  play: async ({ canvasElement, loaded }) =>
    expectNoWrite(canvasElement, loaded.store),
};

export const Locked: Story = {
  parameters: {
    configuration: configuration(SPEC, {
      locks: { [URL]: { lockedBy: 'Preset', lockedValue: 'dig' } },
    }),
  },
  play: async ({ canvasElement, loaded }) => {
    await expect(radios(canvasElement)[1]).toBeChecked();
    await expectNoWrite(canvasElement, loaded.store);
  },
};

export const TableCell: Story = {
  decorators: tableCell([ORIGINAL, DIG, CLIMB]),
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('radiogroup', {
      name: 'Archer: Starting role',
    });
    await expect(group).toHaveClass('config-table-radios');
    await expect(group.style.gridTemplateColumns).toBe(
      'repeat(3, minmax(0, 1fr))',
    );
    await expect(
      group.querySelector('.config-table-unavailable'),
    ).toHaveTextContent('—');
    await expect(canvas.queryByText('Starting role')).toBeNull();
    const dig = canvas.getByRole('radio', {
      name: 'Archer: Starting role: Dig',
    });
    await expect(dig.title).toBe(
      'Archer: Starting role: Dig\nHow the unit starts',
    );
    await userEvent.click(dig);
    await expect(storedSetting(loaded.store, URL).user).toBe('dig');
  },
};

const INHERITED_SPEC = roleSpec({
  inheritFrom: { url: 'Swordsman.role', value: 'inherit' },
  contents: {
    value: 'inherit',
    choices: [{ name: 'inherit', text: 'Default' }, ORIGINAL, DIG],
  },
});
export const TableInherited: Story = {
  args: { spec: INHERITED_SPEC },
  decorators: tableCell(),
  parameters: {
    configuration: configuration(INHERITED_SPEC, {
      user: { 'Swordsman.role': 'dig' },
    }),
  },
  play: async ({ canvasElement, loaded }) => {
    const dig = within(canvasElement).getByRole('radio', {
      name: 'Archer: Starting role: Dig',
    });
    await expect(dig).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
    await userEvent.click(dig);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: 'dig',
      touched: true,
    });
  },
};

const PRESENTED_SPEC = roleSpec({
  valuePresentation: { native: { text: 'Varies by AI' } },
});
export const TablePresentation: Story = {
  args: { spec: PRESENTED_SPEC },
  decorators: tableCell(),
  parameters: { configuration: configuration(PRESENTED_SPEC) },
  play: async ({ canvasElement, loaded }) => {
    await expect(within(canvasElement).getByText('Varies by AI')).toHaveClass(
      'config-table-value-note',
    );
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
  },
};

export const RTL: Story = {
  globals: { direction: 'rtl' },
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('radiogroup');
    await expect(group.closest('[dir]')).toHaveAttribute('dir', 'rtl');
    await expect(
      Array.from(group.querySelectorAll('.form-check'), (check) =>
        Array.from(check.children, (child) => child.tagName),
      ),
    ).toEqual([
      ['INPUT', 'LABEL'],
      ['INPUT', 'LABEL'],
    ]);
  },
};
