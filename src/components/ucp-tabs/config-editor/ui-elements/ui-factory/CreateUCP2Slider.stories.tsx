import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import CreateUCP2Slider from './CreateUCP2Slider';
import { UCP2SliderDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import {
  storedSetting,
  ucp2Option,
  checkboxMarkup,
  expectLegacyFrame,
  markupOutline,
} from '../../../../../testing/stories';

type Spec = UCP2SliderDisplayConfigElement;
const SPEC = ucp2Option<Spec>('ucp.ai_attacklimit.value');
const { url: URL } = SPEC;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Slider/UCP2Slider',
  component: CreateUCP2Slider,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
} satisfies Meta<typeof CreateUCP2Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

const range = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLInputElement>('input[type=range]')!;

export const EnableThenCommitOnMouseUp: Story = {
  play: async ({ canvasElement, loaded }) => {
    await expect(range(canvasElement)).toBeDisabled();
    const header = within(canvasElement).getByRole('checkbox', {
      name: SPEC.header,
    });
    await expect(checkboxMarkup(header)).toBe(
      `div.sword-checkbox > input#${URL}-header.me-2 + label.fs-6[for]`,
    );
    await userEvent.click(header);
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: { enabled: true, sliderValue: 200 },
      touched: true,
    });
    await expect(range(canvasElement)).toBeEnabled();
    fireEvent.change(range(canvasElement), { target: { value: '250' } });
    await expect(storedSetting(loaded.store, URL).user).toEqual({
      enabled: true,
      sliderValue: 200,
    });
    fireEvent.mouseUp(range(canvasElement));
    const value = { enabled: true, sliderValue: 250 };
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: value,
      full: value,
    });
  },
};

export const TypedNumberCommits: Story = {
  parameters: {
    configuration: {
      defined: DEFINED,
      user: { [URL]: { enabled: true, sliderValue: 200 } },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    const number = within(canvasElement).getByRole('spinbutton');
    await userEvent.clear(number);
    await userEvent.type(number, '320');
    await expect(storedSetting(loaded.store, URL).touched).toBeUndefined();
    await userEvent.keyboard('{Enter}');
    const value = { enabled: true, sliderValue: 320 };
    await expect(storedSetting(loaded.store, URL)).toEqual({
      user: value,
      full: value,
      touched: true,
      defined: { enabled: false, sliderValue: 200 },
    });
    await waitFor(() => expect(range(canvasElement)).toHaveValue('320'));
  },
};

/** Known bug: the range saves only on mouse-up; keyboard and touch changes are lost. */
export const KnownBugRangeKeyboardNotSaved: Story = {
  tags: ['known-bug'],
  parameters: {
    configuration: {
      defined: DEFINED,
      user: { [URL]: { enabled: true, sliderValue: 200 } },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    const slider = range(canvasElement);
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.change(slider, { target: { value: '201' } });
    fireEvent.keyUp(slider, { key: 'ArrowRight' });
    fireEvent.touchEnd(slider);
    await expect(slider).toHaveValue('201');
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: { enabled: true, sliderValue: 200 },
      touched: undefined,
    });
  },
};

export const Frame: Story = {
  args: {
    spec: { ...SPEC, style: { className: 'extension', css: { order: 2 } } },
    disabled: true,
  },
  parameters: {
    configuration: {
      defined: DEFINED,
      user: { [URL]: { enabled: true, sliderValue: 200 } },
    },
  },
  play: async ({ canvasElement, loaded }) => {
    const frame = await expectLegacyFrame(canvasElement, loaded.store, URL);
    await expect(markupOutline(frame).slice(0, 8)).toEqual([
      'div.sword-checkbox.extension.ucp-specified.ucp-touched.ucp-accordion.ui-element',
      '  div.ucp-accordion-header.ucp-accordion-header-left-button',
      '    button.accordion-button',
      '      div.sword-checkbox',
      '        input.me-2',
      '        label.fs-6',
      '  div.accordion-collapse.collapse',
      '    div.accordion-body',
    ]);
    await expect(frame.getAttribute('style')).toBe(
      'margin-left: 0px; margin-bottom: 0px; order: 2;',
    );
  },
};
