import type { Meta, StoryContext, StoryObj } from '@storybook/react-vite';
import { mockIPC } from '@tauri-apps/api/mocks';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { parse } from 'yaml';
import EditorApplyButton from './editor-apply-button';
import { ModalWindow } from '../../../modals/abstract-modal';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import {
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
} from '../../../../function/configuration/state';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../function/extensions/state/state';
import { EXTENSION_EDITOR_STATE_ATOM } from '../extension-editor/extension-editor-state';
import { Extension } from '../../../../config/ucp/common';
import { testingMockIPC } from '../../../../testing/mocks';
import {
  applyCaption,
  modalClosed,
  storyIsDefaultStore,
} from '../../../../testing/stories';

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

/** The editor is open on an extension while Archer is active. */
function editingExtension({ loaded }: Pick<StoryContext, 'loaded'>) {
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
}

/** Answers file writes through Tauri's IPC with `onWrite`. */
function answerFileWrites(onWrite: (path: string, text: string) => unknown) {
  const ipc = testingMockIPC();
  const { __TAURI_IPC__: previous } = window;
  mockIPC((cmd, args) => {
    const { message } = args as {
      message?: { cmd?: string; path?: string; contents?: number[] };
    };
    if (message?.cmd !== 'writeFile') return ipc(cmd, args);
    return onWrite(
      message.path!,
      new TextDecoder().decode(Uint8Array.from(message.contents!)),
    );
  });
  // Later stories get the IPC handler they had before.
  return () => {
    Object.assign(window, { __TAURI_IPC__: previous });
  };
}

export const Active: Story = {
  parameters: { configuration: { user: { 'Archer.role': 'melee' } } },
  beforeEach: [
    storyIsDefaultStore,
    editingExtension,
    () => {
      Object.keys(written).forEach((path) => delete written[path]);
      return answerFileWrites((path, text) => {
        written[path] = text;
        return null;
      });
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

export const Rejected: Story = {
  parameters: { configuration: { user: { 'Archer.role': 'melee' } } },
  decorators: [
    (Story) => (
      <>
        <Story />
        <ModalWindow />
      </>
    ),
  ],
  beforeEach: [
    storyIsDefaultStore,
    editingExtension,
    () =>
      answerFileWrites(() => {
        throw Error('disk full');
      }),
  ],
  play: async ({ canvasElement, loaded }) => {
    loaded.store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': true },
    });
    const button = within(canvasElement).getByRole('button');
    const dirty = { text: 'Save to extension *', checkMark: false };
    await waitFor(() => expect(applyCaption(button)).toEqual(dirty));
    await userEvent.click(button);
    const dialog = await screen.findByRole('dialog');
    await expect(dialog).toHaveTextContent('ERROR');
    await expect(dialog).toHaveTextContent('Error: disk full');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ok' }));
    await modalClosed();
    await expect(applyCaption(button)).toEqual(dirty);
  },
};
