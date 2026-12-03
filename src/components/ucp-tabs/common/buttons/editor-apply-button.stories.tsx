import type { Meta, StoryObj } from '@storybook/react-vite';
import { mockIPC } from '@tauri-apps/api/mocks';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { parse } from 'yaml';
import EditorApplyButton from './editor-apply-button';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import {
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
} from '../../../../function/configuration/state';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../function/extensions/state/state';
import { EXTENSION_EDITOR_STATE_ATOM } from '../extension-editor/extension-editor-state';
import { Extension } from '../../../../config/ucp/common';
import { testingMockIPC } from '../../../../testing/mocks';
import { applyCaption, storyIsDefaultStore } from '../../../../testing/stories';

const meta = {
  title: 'Button/Editor apply',
  component: EditorApplyButton,
} satisfies Meta<typeof EditorApplyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inactive: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};

const ARCHER = {
  name: 'Archer',
  type: 'module',
  version: '1.0.0',
  definition: { dependencies: {} },
} as unknown as Extension;

/** Files the save wrote through Tauri's file API, by path. */
const written: { [path: string]: string } = {};

export const Active: Story = {
  parameters: { configuration: { user: { 'Archer.role': 'melee' } } },
  beforeEach: [
    storyIsDefaultStore,
    ({ loaded }) => {
      const state = loaded.store.get(EXTENSION_STATE_REDUCER_ATOM);
      loaded.store.set(EXTENSION_STATE_REDUCER_ATOM, {
        ...state,
        extensions: [ARCHER],
        activeExtensions: [ARCHER],
        explicitlyActivatedExtensions: [ARCHER],
      });
      loaded.store.set(CONFIGURATION_FULL_REDUCER_ATOM, {
        type: 'set-multiple',
        value: { 'Archer.role': 'melee' },
      });
      loaded.store.set(EXTENSION_EDITOR_STATE_ATOM, {
        state: 'active',
        extension: {
          name: 'Applied',
          version: '1.0.0',
          definition: { dependencies: {} },
          config: {},
          // The extension's own file access; the save writes through it.
          io: { handle: fn(async (save) => save({ path: 'C:/applied' })) },
        } as unknown as Extension,
      });
    },
    () => {
      Object.keys(written).forEach((path) => delete written[path]);
      const ipc = testingMockIPC();
      const { __TAURI_IPC__: previous } = window;
      mockIPC((cmd, args) => {
        const { message } = args as {
          message?: { cmd?: string; path?: string; contents?: number[] };
        };
        if (message?.cmd !== 'writeFile') return ipc(cmd, args);
        written[message.path!] = new TextDecoder().decode(
          Uint8Array.from(message.contents!),
        );
        return null;
      });
      // Later stories get the IPC handler they had before.
      return () => {
        Object.assign(window, { __TAURI_IPC__: previous });
      };
    },
  ],
  play: async ({ canvasElement, loaded }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toHaveClass('ucp-button ucp-button-variant', {
      exact: true,
    });
    await expect(applyCaption(button)).toEqual({
      text: 'Saved!',
      checkMark: true,
    });
    await userEvent.hover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBe(
      'config.tooltip.apply',
    );
    loaded.store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': true },
    });
    await waitFor(() =>
      expect(applyCaption(button)).toEqual({
        text: 'Save to extension *',
        checkMark: false,
      }),
    );
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveTextContent('Saved!'));
    const editor = loaded.store.get(EXTENSION_EDITOR_STATE_ATOM);
    if (editor.state !== 'active') throw Error('editor closed');
    await expect(editor.extension.io.handle).toHaveBeenCalledOnce();
    await expect(Object.keys(written).sort()).toEqual([
      'C:/applied/config.yml',
      'C:/applied/definition.yml',
    ]);
    await expect(parse(written['C:/applied/config.yml'])).toMatchObject({
      'config-sparse': {
        modules: {
          Archer: {
            config: { role: { contents: { 'suggested-value': 'melee' } } },
          },
        },
      },
      meta: { version: '1.0.0' },
    });
    await expect(parse(written['C:/applied/definition.yml'])).toEqual({
      dependencies: { Archer: '^1.0.0' },
    });
    await expect(editor.extension.config).toMatchObject({
      meta: { version: '1.0.0' },
    });
    await expect(loaded.store.get(CONFIGURATION_TOUCHED_REDUCER_ATOM)).toEqual(
      {},
    );
  },
};
