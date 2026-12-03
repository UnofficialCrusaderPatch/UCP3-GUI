import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { mockIPC } from '@tauri-apps/api/mocks';
import Launch from './launch';
import {
  AUTOSAVE_ON_LAUNCH,
  LAUNCH_SETTINGS_ATOM,
} from '../../../function/gui-settings/settings';
import { testingMockIPC } from '../../../testing/mocks';

const SETTINGS = {
  gameDataPath: '',
  view: false,
  console: { show: false },
  customEnvVariables: {},
  customLaunchArguments: '',
  logLevel: { file: 'DEFAULT', console: 'DEFAULT' },
  security: true,
  allowMultipleInstances: false,
};

const meta = {
  title: 'Checkbox/Launch toggles',
  component: Launch,
  beforeEach: ({ loaded }) => {
    // No game folder: the game starters show empty versions.
    const ipc = testingMockIPC();
    const { __TAURI_IPC__: previous } = window;
    mockIPC((cmd, args) =>
      cmd.endsWith('|get_config_recent_folders') ? [] : ipc(cmd, args),
    );
    loaded.store.set(LAUNCH_SETTINGS_ATOM, structuredClone(SETTINGS));
    loaded.store.set(AUTOSAVE_ON_LAUNCH, true);
    // Later stories get the IPC handler they had before.
    return () => {
      Object.assign(window, { __TAURI_IPC__: previous });
    };
  },
} satisfies Meta<typeof Launch>;

export default meta;
type Story = StoryObj<typeof meta>;

const optionRow = (canvasElement: HTMLElement, text: string) =>
  within(canvasElement)
    .getByText(text)
    .closest('.launch__options__box--ucp-checkbox') as HTMLElement;

export const Switches: Story = {
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    const view = await canvas.findByRole('checkbox', {
      name: 'View launch options',
    });
    await expect(view).not.toBeChecked();
    await userEvent.click(view);
    await expect(loaded.store.get(LAUNCH_SETTINGS_ATOM).view).toBe(true);
    await expect(
      canvas.getByRole('checkbox', { name: 'Hide launch options' }),
    ).toBeChecked();
    const autoSave = canvas.getByRole('checkbox', {
      name: 'Save (apply) configuration before launching the game',
    });
    await expect(autoSave).toBeChecked();
    await userEvent.click(autoSave);
    await expect(loaded.store.get(AUTOSAVE_ON_LAUNCH)).toBe(false);
  },
};

export const Checkboxes: Story = {
  play: async ({ canvasElement, loaded }) => {
    const canvas = within(canvasElement);
    const row = (text: string) => optionRow(canvasElement, text);
    const settings = () => loaded.store.get(LAUNCH_SETTINGS_ATOM);
    const showConsole = within(row('Show Console')).getByRole('checkbox');
    await userEvent.click(showConsole);
    await expect(settings().console.show).toBe(true);
    await userEvent.click(row('Show Console'));
    await expect(settings().console.show).toBe(false);
    await userEvent.click(
      within(row('Disable Security')).getByRole('checkbox'),
    );
    await expect(settings().security).toBe(false);
    const multiple = canvas.getByRole('checkbox', {
      name: 'Allow Multiple Games',
    });
    await userEvent.click(multiple);
    await expect(settings().allowMultipleInstances).toBe(true);
    await userEvent.click(row('Allow Multiple Games'));
    await expect(settings().allowMultipleInstances).toBe(false);
  },
};

/** Known bug: the console and security checkboxes have no accessible name. */
export const KnownBugUnnamedCheckboxes: Story = {
  tags: ['known-bug'],
  play: async ({ canvasElement }) => {
    const box = (text: string) =>
      within(optionRow(canvasElement, text)).getByRole('checkbox');
    await expect(box('Show Console')).not.toHaveAccessibleName();
    await expect(box('Disable Security')).not.toHaveAccessibleName();
    await expect(box('Allow Multiple Games')).toHaveAccessibleName(
      'Allow Multiple Games',
    );
  },
};
