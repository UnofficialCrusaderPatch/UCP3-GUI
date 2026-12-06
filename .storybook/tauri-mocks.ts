// Imported before any application module: the Tauri window module reads the
// window metadata when it is first imported.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { mocked } from 'storybook/test';
import { parse } from 'yaml';
import { testingMockIPC } from '../src/testing/mocks';
import { loadYaml, resolveResourcePath } from '../src/tauri/tauri-files';
import Result from '../src/util/structs/result';

/** The GUI language files, keyed by their path below `resources/`. */
const LANGUAGE_FILES = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../resources/lang/**/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([path, text]) => [path.replace('../resources/', ''), parse(text)]),
);

mockWindows('main');
mockIPC(testingMockIPC());

// tauri-files is spy-mocked by the preview (Storybook) and the story runner
// (Vitest); every other export keeps its implementation.
mocked(resolveResourcePath).mockImplementation(async (paths) =>
  [paths].flat().join('/'),
);
mocked(loadYaml).mockImplementation(async (path) =>
  path in LANGUAGE_FILES
    ? Result.ok(LANGUAGE_FILES[path])
    : Result.err(`not a language file: ${path}`),
);
