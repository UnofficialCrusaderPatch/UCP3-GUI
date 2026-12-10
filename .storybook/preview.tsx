import './tauri-mocks';
import '../src/components/variables.css';
import '../src/components/base.css';
import '../src/components/window.css';

import { Suspense } from 'react';
import { Provider, createStore } from 'jotai';
import { parse } from 'yaml';
import type { Preview } from '@storybook/react-vite';
import { sb } from 'storybook/test';
import { EXTENSION_STATE_REDUCER_ATOM } from '../src/function/extensions/state/state';
import {
  CONFIGURATION_USER_REDUCER_ATOM,
  ConfigurationLock,
} from '../src/function/configuration/state';
import { LANGUAGE_ATOM } from '../src/function/gui-settings/settings';
// eslint-disable-next-line import/no-unresolved
import languages from '../resources/lang/languages.yaml?raw';

sb.mock('../src/tauri/tauri-files.ts', { spy: true });
sb.mock('../src/tauri/compat/fs.ts', { spy: true });
sb.mock('../src/hooks/jotai/base.ts', { spy: true });
sb.mock('../src/function/game-folder/utils.ts', { spy: true });

/** `parameters.configuration`: option defaults, saved user values and locks. */
type StoryConfiguration = {
  defined?: Record<string, unknown>;
  user?: Record<string, unknown>;
  locks?: Record<string, ConfigurationLock>;
};

const preview: Preview = {
  globalTypes: {
    direction: {
      description: 'Text direction',
      toolbar: { icon: 'transfer', items: ['ltr', 'rtl'], dynamicTitle: true },
    },
    language: {
      description: 'GUI language',
      toolbar: {
        icon: 'globe',
        items: Object.entries(parse(languages) as Record<string, string>).map(
          ([value, title]) => ({ value, title }),
        ),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { direction: 'ltr', language: 'en' },
  // A fresh store per story, filled through the application's own reducers.
  loaders: [
    ({ parameters, globals }) => {
      const {
        defined = {},
        user = {},
        locks = {},
      } = structuredClone(
        (parameters.configuration as StoryConfiguration | undefined) ?? {},
      );
      const store = createStore();
      store.set(LANGUAGE_ATOM, globals.language);
      store.set(CONFIGURATION_USER_REDUCER_ATOM, {
        type: 'reset',
        value: user,
      });
      const extensionsState = store.get(EXTENSION_STATE_REDUCER_ATOM);
      store.set(EXTENSION_STATE_REDUCER_ATOM, {
        ...extensionsState,
        configuration: { ...extensionsState.configuration, defined, locks },
      });
      return { store };
    },
  ],
  decorators: [
    (Story, { loaded, globals }) => (
      <Provider store={loaded.store}>
        <div dir={globals.direction}>
          <Suspense>
            <Story />
          </Suspense>
        </div>
      </Provider>
    ),
  ],
};

export default preview;
