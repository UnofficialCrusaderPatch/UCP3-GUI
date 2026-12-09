import { describe, it, vi } from 'vitest';
import {
  composeStories,
  composeStory,
  setProjectAnnotations,
} from '@storybook/react-vite';
import preview from '../.storybook/preview';

vi.mock('./tauri/tauri-files', { spy: true });
vi.mock('./tauri/compat/fs', { spy: true });
vi.mock('./hooks/jotai/base', { spy: true });
vi.mock('./function/game-folder/utils', { spy: true });

setProjectAnnotations(preview);

// Imported after the preview, which installs the Tauri mocks.
const files = await Promise.all(
  Object.entries(
    import.meta.glob<Parameters<typeof composeStories>[0]>(
      './**/*.stories.tsx',
    ),
  ).map(async ([path, load]) => [path, await load()] as const),
);

/** Every story renders and passes its `play` check. */
describe.each(files)('%s', (_, file) => {
  it.each(
    Object.entries(composeStories(file)) as [
      string,
      ReturnType<typeof composeStory>,
    ][],
  )('%s', async (_name, Story) => {
    await Story.run();
  });
});
