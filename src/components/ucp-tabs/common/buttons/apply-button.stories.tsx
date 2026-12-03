import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, mocked, userEvent, waitFor, within } from 'storybook/test';
import { parse } from 'yaml';
import ApplyButton from './apply-button';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import {
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  UCP_CONFIG_FILE_ATOM,
} from '../../../../function/configuration/state';
import { writeTextFile } from '../../../../tauri/tauri-files';
import Result from '../../../../util/structs/result';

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
    await expect(button).toHaveTextContent('Applied');
    await userEvent.hover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBe(
      'config.tooltip.apply',
    );
    await userEvent.unhover(button);
    await expect(loaded.store.get(STATUS_BAR_MESSAGE_ATOM)).toBeUndefined();
  },
};

export const Dirty: Story = {
  beforeEach: ({ loaded }) => {
    loaded.store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
      type: 'set-multiple',
      value: { 'Archer.role': true },
    });
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toHaveTextContent('Apply *');
    await userEvent.click(button);
    await waitFor(() => expect(writeTextFile).toHaveBeenCalledOnce());
    const [path, text] = mocked(writeTextFile).mock.calls[0];
    await expect(path).toBe(FILE);
    await expect(parse(text)).toMatchObject({
      meta: { version: '1.0.0' },
      active: true,
    });
  },
};
