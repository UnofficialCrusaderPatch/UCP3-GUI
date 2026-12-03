import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import EditorApplyButton from './editor-apply-button';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { CONFIGURATION_TOUCHED_REDUCER_ATOM } from '../../../../function/configuration/state';
import { EXTENSION_EDITOR_STATE_ATOM } from '../extension-editor/extension-editor-state';
import { Extension } from '../../../../config/ucp/common';
import { storyIsDefaultStore } from '../../../../testing/stories';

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

export const Active: Story = {
  beforeEach: [
    storyIsDefaultStore,
    ({ loaded }) => {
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
  ],
  play: async ({ canvasElement, loaded }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toHaveTextContent('Saved!');
    await userEvent.hover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBe(
      'config.tooltip.apply',
    );
    loaded.store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': true },
    });
    await waitFor(() =>
      expect(button).toHaveTextContent('Save to extension *'),
    );
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveTextContent('Saved!'));
    const editor = loaded.store.get(EXTENSION_EDITOR_STATE_ATOM);
    if (editor.state !== 'active') throw Error('editor closed');
    await expect(editor.extension.io.handle).toHaveBeenCalledOnce();
    await expect(editor.extension.config).toMatchObject({
      meta: { version: '1.0.0' },
    });
    await expect(loaded.store.get(CONFIGURATION_TOUCHED_REDUCER_ATOM)).toEqual(
      {},
    );
  },
};
