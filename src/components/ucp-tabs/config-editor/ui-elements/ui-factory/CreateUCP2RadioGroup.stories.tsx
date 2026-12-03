import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import CreateUCP2RadioGroup from './CreateUCP2RadioGroup';
import { UCP2RadioGroupDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import {
  storedSetting,
  ucp2Option,
  checkboxMarkup,
  expectLegacyFrame,
  markupOutline,
} from '../../../../../testing/stories';

type Spec = UCP2RadioGroupDisplayConfigElement;
const TARGET = ucp2Option<Spec>('ucp.ai_attacktarget');
const COLOR = ucp2Option<Spec>('ucp.o_playercolor');
const SEED = ucp2Option<Spec>('ucp.o_seed_modification_possibility_title');

const configuration = (spec: Spec, more = {}) => ({
  defined: getConfigDefaults([spec] as never),
  ...more,
});
const enabledColor = (value = {}) =>
  configuration(COLOR, {
    user: {
      [COLOR.url]: { enabled: true, choice: 'red', note: 'kept', ...value },
    },
  });

const meta = {
  title: 'Radio/UCP2RadioGroup',
  component: CreateUCP2RadioGroup,
  args: { spec: TARGET, disabled: false, className: '' },
  parameters: { configuration: configuration(TARGET) },
} satisfies Meta<typeof CreateUCP2RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const radios = (canvasElement: HTMLElement) =>
  within(canvasElement).getAllByRole('radio') as HTMLInputElement[];

export const HeaderOff: Story = {
  args: { spec: { ...TARGET, hasHeader: false } as Spec },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('checkbox')).toBeNull();
    await expect(
      canvasElement.querySelector('.accordion-body label')!.textContent,
    ).toBe(`${TARGET.header}${TARGET.text}`);
    await expect(radios(canvasElement).every((input) => input.disabled)).toBe(
      true,
    );
  },
};

export const EnableOff: Story = {
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    const inputs = radios(canvasElement);
    await expect(inputs.some((input) => input.checked)).toBe(false);
    await expect(inputs.every((input) => input.disabled)).toBe(true);
    const header = canvas.getByRole('checkbox', { name: TARGET.header });
    await expect(checkboxMarkup(header)).toBe(
      `div.sword-checkbox > input#${TARGET.url}-header.me-2 + label.fs-6[for]`,
    );
    await userEvent.click(header);
    await expect(storedSetting(loaded.store, TARGET.url)).toMatchObject({
      user: { enabled: true, choice: '' },
      full: { enabled: true, choice: '' },
      touched: true,
    });
  },
};

export const EnabledWithChoice: Story = {
  args: { spec: COLOR },
  parameters: { configuration: enabledColor() },
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('red')).toBeChecked();
    await userEvent.click(canvas.getByLabelText('red'));
    let stored = storedSetting(loaded.store, COLOR.url);
    await expect(stored.user).toEqual({
      enabled: true,
      choice: 'red',
      note: 'kept',
    });
    await expect(stored.touched).toBe(true);
    await userEvent.click(canvas.getByLabelText('blue'));
    const blue = { enabled: true, choice: 'blue', note: 'kept' };
    stored = storedSetting(loaded.store, COLOR.url);
    await expect(stored.user).toEqual(blue);
    await expect(stored.full).toEqual(blue);
    await userEvent.click(canvas.getByRole('checkbox', { name: COLOR.header }));
    await expect(storedSetting(loaded.store, COLOR.url).user).toEqual({
      enabled: false,
      choice: 'blue',
      note: 'kept',
    });
  },
};

export const Subtext: Story = {
  args: { spec: SEED },
  parameters: { configuration: configuration(SEED) },
  play: async ({ canvasElement }) => {
    const subtexts = Array.from(
      canvasElement.querySelectorAll('.form-check .fs-8'),
      (element) => element.textContent,
    );
    await expect(subtexts).toEqual(
      (SEED.contents as { choices: { subtext: string }[] }).choices.map(
        (choice) => choice.subtext,
      ),
    );
  },
};

export const NestedParentDisabled: Story = {
  args: { spec: COLOR, disabled: true },
  parameters: { configuration: enabledColor() },
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('checkbox')).toBeDisabled();
    await expect(radios(canvasElement).every((input) => input.disabled)).toBe(
      true,
    );
    await userEvent.click(canvas.getByLabelText('blue'));
    await expect(
      storedSetting(loaded.store, COLOR.url).touched,
    ).toBeUndefined();
  },
};

export const Locked: Story = {
  args: { spec: COLOR },
  parameters: {
    configuration: configuration(COLOR, {
      locks: {
        [COLOR.url]: {
          lockedBy: 'Preset',
          lockedValue: { enabled: true, choice: 'blue' },
        },
      },
    }),
  },
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('checkbox')).toBeDisabled();
    await expect(canvas.getByLabelText('blue')).toBeChecked();
    await expect(radios(canvasElement).every((input) => input.disabled)).toBe(
      true,
    );
    await userEvent.click(canvas.getByLabelText('red'));
    await expect(storedSetting(loaded.store, COLOR.url).user).toBeUndefined();
  },
};

export const RTL: Story = {
  args: { spec: ucp2Option<Spec>('ucp.ai_attacktarget', 'ar') },
  globals: { direction: 'rtl' },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('.ucp-accordion')!.closest('[dir]'),
    ).toHaveAttribute('dir', 'rtl');
    await expect(
      Array.from(canvasElement.querySelectorAll('.form-check'), (check) =>
        Array.from(check.children, (child) => child.tagName),
      ),
    ).toEqual(Array(3).fill(['INPUT', 'LABEL']));
  },
};

export const ArrowKeys: Story = {
  args: { spec: COLOR },
  parameters: { configuration: enabledColor() },
  play: async ({ canvasElement, loaded }) => {
    const inputs = radios(canvasElement);
    await expect(inputs.map((input) => input.name)).toEqual(
      Array(8).fill(COLOR.url),
    );
    const red = inputs.findIndex((input) => input.checked);
    inputs[red].focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(inputs[red + 1]).toBeChecked();
    await expect(storedSetting(loaded.store, COLOR.url).user).toEqual({
      enabled: true,
      choice: inputs[red + 1].value,
      note: 'kept',
    });
  },
};

export const Frame: Story = {
  args: {
    spec: {
      ...COLOR,
      style: { className: 'extension', css: { marginLeft: 12, order: 2 } },
    },
    disabled: true,
  },
  parameters: { configuration: enabledColor() },
  play: async ({ canvasElement, loaded }) => {
    const frame = await expectLegacyFrame(
      canvasElement,
      loaded.store,
      COLOR.url,
    );
    await expect(markupOutline(frame).slice(0, 8)).toEqual([
      'div.col.sword-checkbox.extension.ucp-specified.ucp-touched.ucp-accordion.ui-element',
      '  div.ucp-accordion-header.ucp-accordion-header-left-button',
      '    button.accordion-button',
      '      div.sword-checkbox',
      '        input.me-2',
      '        label.fs-6',
      '  div.accordion-collapse.collapse',
      '    div.accordion-body',
    ]);
    await expect(frame.getAttribute('style')).toBe(
      'margin-left: 12px; margin-bottom: 0px; order: 2;',
    );
  },
};
