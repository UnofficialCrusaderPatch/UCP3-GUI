import type { Meta, StoryObj } from '@storybook/react-vite';
import { mockIPC } from '@tauri-apps/api/mocks';
import { expect, mocked, userEvent, waitFor, within } from 'storybook/test';
import CreateFileInput from './CreateFileInput';
import { FileInputDisplayConfigElement } from '../../../../../config/ucp/common';
import { getConfigDefaults } from '../../../../../config/ucp/extension-util';
import { useCurrentGameFolder } from '../../../../../function/game-folder/utils';
import { testingMockIPC } from '../../../../../testing/mocks';
import { storedSetting } from '../../../../../testing/stories';

const URL = 'Archer.map';
const SPEC = {
  name: 'Archer-map',
  display: 'FileInput',
  text: 'Map',
  url: URL,
  contents: { value: 'ucp/resources/old.map', filter: 'files' },
} as unknown as FileInputDisplayConfigElement;
const DEFINED = getConfigDefaults([SPEC] as never);

const meta = {
  title: 'Input/FileInput',
  component: CreateFileInput,
  args: { spec: SPEC, disabled: false, className: '' },
  parameters: { configuration: { defined: DEFINED } },
  // The file dialog answers with a Windows path inside the game folder.
  beforeEach: () => {
    const gameFolder = mocked(useCurrentGameFolder).mockReturnValue('C:/game');
    const ipc = testingMockIPC();
    const { __TAURI_IPC__: previous } = window;
    mockIPC((cmd, args) => {
      const { message } = args as { message?: { cmd?: string } };
      if (message?.cmd !== 'openDialog') return ipc(cmd, args);
      return 'C:\\game\\ucp\\resources\\new.map';
    });
    // Later stories get the IPC handler they had before.
    return () => {
      Object.assign(window, { __TAURI_IPC__: previous });
      gameFolder.mockReset();
    };
  },
} satisfies Meta<typeof CreateFileInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Browse: Story = {
  play: async ({ canvasElement, loaded }) => {
    const input = within(canvasElement).getByRole('textbox', { name: 'Map' });
    await expect(input).toHaveValue('ucp/resources/old.map');
    await userEvent.click(within(canvasElement).getByRole('button'));
    await waitFor(() => expect(input).toHaveValue('ucp/resources/new.map'));
    await expect(storedSetting(loaded.store, URL)).toMatchObject({
      user: 'ucp/resources/new.map',
      full: 'ucp/resources/new.map',
      touched: true,
    });
  },
};
