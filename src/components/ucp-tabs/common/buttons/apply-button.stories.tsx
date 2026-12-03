import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, mocked, userEvent, waitFor, within } from 'storybook/test';
import { parse } from 'yaml';
import ApplyButton from './apply-button';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import {
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  UCP_CONFIG_FILE_ATOM,
} from '../../../../function/configuration/state';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../function/extensions/state/state';
import { Extension } from '../../../../config/ucp/common';
import { writeTextFile } from '../../../../tauri/tauri-files';
import Result from '../../../../util/structs/result';
import { applyCaption } from '../../../../testing/stories';

const FILE = 'C:/game/ucp-config.yml';

const meta = {
  title: 'Button/Apply',
  component: ApplyButton,
  beforeEach: ({ loaded }) => {
    loaded.store.set(UCP_CONFIG_FILE_ATOM, FILE);
    const write = mocked(writeTextFile).mockResolvedValue(Result.ok(undefined));
    return () => write.mockReset();
  },
} satisfies Meta<typeof ApplyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Applied: Story = {
  play: async ({ canvasElement, loaded }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toHaveClass('ucp-button ucp-button-variant', {
      exact: true,
    });
    await expect(applyCaption(button)).toEqual({
      text: 'Applied',
      checkMark: true,
    });
    await userEvent.hover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBe(
      'config.tooltip.apply',
    );
    await userEvent.unhover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBeUndefined();
  },
};

const ARCHER = {
  name: 'Archer',
  type: 'module',
  version: '1.0.0',
  definition: {},
} as unknown as Extension;

export const Dirty: Story = {
  parameters: { configuration: { user: { 'Archer.role': 'melee' } } },
  beforeEach: ({ loaded }) => {
    const state = loaded.store.get(EXTENSION_STATE_REDUCER_ATOM);
    loaded.store.set(EXTENSION_STATE_REDUCER_ATOM, {
      ...state,
      activeExtensions: [ARCHER],
      explicitlyActivatedExtensions: [ARCHER],
    });
    loaded.store.set(CONFIGURATION_FULL_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': 'melee' },
    });
    loaded.store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': true },
    });
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(applyCaption(button)).toEqual({
      text: 'Apply *',
      checkMark: false,
    });
    await userEvent.click(button);
    await waitFor(() => expect(writeTextFile).toHaveBeenCalledOnce());
    const [path, text] = mocked(writeTextFile).mock.calls[0];
    await expect(path).toBe(FILE);
    const role = (contents: object) => ({
      modules: { Archer: { config: { role: { contents } } } },
    });
    await expect(parse(text)).toMatchObject({
      meta: { version: '1.0.0' },
      active: true,
      'config-sparse': role({ 'suggested-value': 'melee' }),
      'config-full': role({ value: 'melee' }),
    });
  },
};
