import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import CreateUCP2SliderChoice from './CreateUCP2SliderChoice';
import { UCP2SliderChoiceDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import {
  storedSetting,
  ucp2Option,
  checkboxMarkup,
  expectLegacyFrame,
  markupOutline,
} from '../../../../../testing/stories';

type Spec = UCP2SliderChoiceDisplayConfigElement;
const SPEC = ucp2Option<Spec>('ucp.ai_addattack');
const { url: URL } = SPEC;
const DEFINED = getConfigDefaults([SPEC] as never);

const enabled = (value = {}) => ({
  enabled: true,
  choice: 'absolute',
  choices: { absolute: { slider: 5 }, relative: { slider: 0.3 } },
  ...value,
});
const saved = (value = {}) => ({
  defined: DEFINED,
  user: { [URL]: enabled(value) },
});
const locked = {
  defined: DEFINED,
  locks: { [URL]: { lockedBy: 'Preset', lockedValue: enabled() } },
};

const meta = {
  title: 'Radio/UCP2SliderChoice',
  component: CreateUCP2SliderChoice,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateUCP2SliderChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

function controls(canvasElement: HTMLElement) {
  const all = (selector: string) =>
    Array.from(canvasElement.querySelectorAll<HTMLInputElement>(selector));
  return {
    radios: all('input[type=radio]'),
    ranges: all('input[type=range]'),
    numbers: all('input[type=number]'),
  };
}
const disabledStates = (inputs: HTMLInputElement[]) =>
  inputs.map((input) => input.disabled);

export const Off: Story = {
  play: async ({ canvasElement }) => {
    const { radios, ranges, numbers } = controls(canvasElement);
    await expect(radios.some((input) => input.checked)).toBe(false);
    await expect(disabledStates([...radios, ...ranges, ...numbers])).toEqual(
      Array(6).fill(true),
    );
  },
};

export const EnableToggle: Story = {
  play: async ({ canvasElement, loaded }) => {
    const header = within(canvasElement).getByRole('checkbox', {
      name: SPEC.header,
    });
    await expect(checkboxMarkup(header)).toBe(
      `div.sword-checkbox.d-flex.align-items-center > input#${URL}-header.me-2 + label.fs-6[for]`,
    );
    const write = async (on: boolean) => {
      await userEvent.click(header);
      const value = { ...(DEFINED[URL] as object), enabled: on };
      await expect(storedSetting(loaded.store, URL)).toMatchObject({
        user: value,
        full: value,
        touched: true,
      });
    };
    await write(true);
    await expect(controls(canvasElement).radios[0]).toBeEnabled();
    await write(false);
    await expect(controls(canvasElement).radios[0]).toBeDisabled();
  },
};

export const ReselectDefault: Story = {
  parameters: { configuration: { defined: { [URL]: enabled() } } },
  play: async ({ canvasElement, loaded }) => {
    const [first] = controls(canvasElement).radios;
    await expect(first).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
    await userEvent.click(first);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: enabled(),
      full: enabled(),
      touched: true,
    });
  },
};

async function expectNoWrite(
  canvasElement: HTMLElement,
  store: Parameters<typeof storedSetting>[0],
) {
  const { radios, ranges, numbers } = controls(canvasElement);
  const header = within(canvasElement).getByRole('checkbox');
  await expect(
    disabledStates([
      header as HTMLInputElement,
      ...radios,
      ...ranges,
      ...numbers,
    ]),
  ).toEqual(Array(7).fill(true));
  await userEvent.click(radios[1]);
  await userEvent.click(header);
  await expect(storedSetting(store, URL)).toMatchObject({
    user: enabled(),
    touched: undefined,
  });
}

export const ParentDisabled: Story = {
  args: { disabled: true },
  parameters: { configuration: saved() },
  play: async ({ canvasElement, loaded }) =>
    expectNoWrite(canvasElement, loaded.store),
};

const GATE = 'ucp.ai_addattack_gate';
export const PredicateDisabled: Story = {
  args: { spec: { ...SPEC, enabled: GATE } },
  parameters: {
    configuration: {
      defined: { ...DEFINED, [GATE]: false },
      user: { [URL]: enabled(), [GATE]: false },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    await userEvent.hover(canvasElement.querySelector('.ucp-accordion')!);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBeUndefined();
    await expectNoWrite(canvasElement, loaded.store);
  },
};

export const ActiveFirst: Story = {
  parameters: { configuration: saved() },
  play: async ({ canvasElement, loaded }) => {
    const { radios, ranges, numbers } = controls(canvasElement);
    await expect(radios[0]).toBeChecked();
    await expect(disabledStates(ranges)).toEqual([false, true]);
    await expect(disabledStates(numbers)).toEqual([false, true]);
    await expect(
      [...ranges, ...numbers].map((input) => [
        input.id,
        input.min,
        input.max,
        input.title,
      ]),
    ).toEqual([
      [`${URL}-slider-absolute`, '0', '250', ''],
      [`${URL}-slider-relative`, '0', '30', ''],
      [`${URL}-input-absolute`, '0', '250', `key: ${URL}`],
      [`${URL}-input-relative`, '0', '3', `key: ${URL}`],
    ]);
    const row = ranges[0].closest('.row')!.parentElement!;
    await expect(row.getAttribute('style')).toBe(
      'margin-left: 0px; margin-bottom: 0px;',
    );
    await expect(markupOutline(row)).toEqual([
      'div.col',
      '  div.row',
      '    div.col-auto',
      '      label.form-label',
      '    div.col-7',
      '      input.ucp-slider',
      '    div.col-1',
      '      label.form-label',
      '    div.col-2',
      '      input.text-light.fs-7.lh-1.text-end.form-control',
    ]);
    fireEvent.change(ranges[0], { target: { value: '7' } });
    await expect(storedSetting(loaded.store, URL).touched).toBeUndefined();
    fireEvent.mouseUp(ranges[0]);
    const value = enabled({
      choices: { absolute: { slider: 7 }, relative: { slider: 0.3 } },
    });
    const stored = storedSetting(loaded.store, URL);
    await expect(stored.user).toEqual(value);
    await expect(stored.full).toEqual(value);
    await expect(stored.touched).toBe(true);
  },
};

export const SwitchKeepsOtherSlider: Story = {
  parameters: {
    configuration: saved({
      choices: { absolute: { slider: 7 }, relative: { slider: 0.3 } },
    }),
  },
  play: async ({ canvasElement, loaded }) => {
    await userEvent.click(controls(canvasElement).radios[1]);
    const { radios, ranges, numbers } = controls(canvasElement);
    await expect(radios[1]).toBeChecked();
    await expect(disabledStates(ranges)).toEqual([true, false]);
    await expect(disabledStates(numbers)).toEqual([true, false]);
    const value = enabled({
      choice: 'relative',
      choices: { absolute: { slider: 7 }, relative: { slider: 0.3 } },
    });
    const stored = storedSetting(loaded.store, URL);
    await expect(stored.user).toEqual(value);
    await expect(stored.full).toEqual(value);
    await expect(stored.touched).toBe(true);
  },
};

export const StepScaling: Story = {
  parameters: { configuration: saved({ choice: 'relative' }) },
  play: async ({ canvasElement, loaded }) => {
    const { ranges, numbers } = controls(canvasElement);
    await expect(ranges[1]).toHaveValue('3');
    fireEvent.change(numbers[1], { target: { value: '1.5' } });
    await expect(ranges[1]).toHaveValue('15');
    await expect(
      (storedSetting(loaded.store, URL).user as ReturnType<typeof enabled>)
        .choices.relative.slider,
    ).toBe(1.5);
    fireEvent.change(numbers[1], { target: { value: '1.55' } });
    const value = enabled({
      choice: 'relative',
      choices: { absolute: { slider: 5 }, relative: { slider: 1.55 } },
    });
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: value,
      full: value,
    });
  },
};

export const Locked: Story = {
  parameters: { configuration: locked },
  play: async ({ canvasElement, loaded }) => {
    const { radios, ranges, numbers } = controls(canvasElement);
    await expect(within(canvasElement).getByRole('checkbox')).toBeDisabled();
    await expect(radios[0]).toBeChecked();
    await expect(disabledStates([...radios, ...ranges, ...numbers])).toEqual(
      Array(6).fill(true),
    );
    await userEvent.click(radios[1]);
    await expect(radios[0]).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toBeUndefined();
  },
};

export const RTL: Story = {
  args: { spec: ucp2Option<Spec>('ucp.ai_addattack', 'ar') },
  globals: { direction: 'rtl' },
  parameters: { configuration: saved() },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('.ucp-accordion')!.closest('[dir]'),
    ).toHaveAttribute('dir', 'rtl');
    await expect(
      Array.from(
        canvasElement.querySelectorAll('.form-check > div:first-child'),
        (row) => Array.from(row.children, (child) => child.tagName),
      ),
    ).toEqual(Array(2).fill(['INPUT', 'LABEL']));
  },
};

export const ArrowKeys: Story = {
  parameters: { configuration: saved() },
  play: async ({ canvasElement, loaded }) => {
    const { radios } = controls(canvasElement);
    await expect(radios.map((input) => input.name)).toEqual([URL, URL]);
    await expect(radios.map((input) => input.id)).toEqual([
      `${URL}-radio-absolute`,
      `${URL}-radio-relative`,
    ]);
    radios[0].focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(radios[1]).toBeChecked();
    await expect(storedSetting(loaded.store, URL).user).toEqual(
      enabled({ choice: 'relative' }),
    );
  },
};

export const ResetRestoresDefault: Story = {
  parameters: { configuration: { defined: { [URL]: enabled() } } },
  play: async ({ canvasElement, loaded }) => {
    fireEvent.change(controls(canvasElement).numbers[0], {
      target: { value: '9' },
    });
    let stored = storedSetting(loaded.store, URL);
    await expect(stored.user).toEqual(
      enabled({
        choices: { absolute: { slider: 9 }, relative: { slider: 0.3 } },
      }),
    );
    await expect(stored.defined).toEqual(enabled());
    await userEvent.hover(canvasElement.querySelector('.ucp-accordion')!);
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Reset' }),
    );
    stored = storedSetting(loaded.store, URL);
    await expect(stored.user).toBeUndefined();
    await expect(stored.full).toEqual(enabled());
    await waitFor(() =>
      expect(controls(canvasElement).numbers[0]).toHaveValue(5),
    );
  },
};

export const RangeKeyAndTouchCommit: Story = {
  parameters: { configuration: saved() },
  play: async ({ canvasElement, loaded }) => {
    const [range] = controls(canvasElement).ranges;
    const commits = async (event: 'keyUp' | 'touchEnd', slider: number) => {
      const before = storedSetting(loaded.store, URL).user;
      fireEvent.change(range, { target: { value: String(slider) } });
      await expect(storedSetting(loaded.store, URL).user).toBe(before);
      fireEvent[event](range, { key: 'ArrowRight' });
      const value = enabled({
        choices: { absolute: { slider }, relative: { slider: 0.3 } },
      });
      await expect(storedSetting(loaded.store, URL)).toMatchObject({
        user: value,
        full: value,
        touched: true,
      });
    };
    await commits('keyUp', 6);
    await commits('touchEnd', 8);
  },
};

const STEP_03 = {
  ...SPEC,
  contents: {
    ...SPEC.contents,
    choices: (SPEC.contents as { choices: object[] }).choices.map(
      (choice, index) => (index === 1 ? { ...choice, step: 0.3 } : choice),
    ),
  },
} as Spec;
export const IdleRangeWritesNothing: Story = {
  args: { spec: STEP_03 },
  parameters: {
    configuration: saved({
      choice: 'relative',
      choices: { absolute: { slider: 5 }, relative: { slider: 0.9 } },
    }),
  },
  play: async ({ canvasElement, loaded }) => {
    const range = controls(canvasElement).ranges[1];
    fireEvent.mouseUp(range);
    fireEvent.keyUp(range, { key: 'Tab' });
    fireEvent.touchEnd(range);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: enabled({
        choice: 'relative',
        choices: { absolute: { slider: 5 }, relative: { slider: 0.9 } },
      }),
      touched: undefined,
    });
  },
};

export const Frame: Story = {
  args: {
    spec: { ...SPEC, style: { className: 'extension', css: { order: 2 } } },
    disabled: true,
  },
  parameters: { configuration: saved() },
  play: async ({ canvasElement, loaded }) => {
    const frame = await expectLegacyFrame(canvasElement, loaded.store, URL);
    await expect(markupOutline(frame).slice(0, 8)).toEqual([
      'div.sword-checkbox.extension.ucp-specified.ucp-touched.ucp-accordion.ui-element',
      '  div.ucp-accordion-header.ucp-accordion-header-left-button',
      '    button.accordion-button',
      '      div.sword-checkbox.d-flex.align-items-center',
      '        input.me-2',
      '        label.fs-6',
      '  div.accordion-collapse.collapse',
      '    div.accordion-body',
    ]);
    await expect(frame.getAttribute('style')).toBe('order: 2;');
  },
};
