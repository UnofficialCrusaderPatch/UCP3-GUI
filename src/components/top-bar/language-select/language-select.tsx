import './language-select.css';
import translateIcon from 'assets/misc/translate.svg';

import { startTransition } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import SvgHelper from '../../general/svg-helper';
import { LANGUAGE_ATOM } from '../../../function/gui-settings/settings';
import { AVAILABLE_LANGUAGES_ATOM } from '../../../localization/localization';
import { getStore } from '../../../hooks/jotai/base';
import { ASYNC_GAME_FOLDER_ATOM } from '../../../function/game-folder/interface';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../function/extensions/state/state';
import {
  loadExtensionLocales,
  selectExtensionLanguage,
} from '../../../function/extensions/discovery/discovery';
import Logger from '../../../util/scripts/logging';

const LOGGER = new Logger('language-select.tsx');

async function readPackageLocales() {
  try {
    // A folder that is still loading was discovered without the new language.
    await getStore().get(ASYNC_GAME_FOLDER_ATOM);
    const { extensions, activeExtensions } = getStore().get(
      EXTENSION_STATE_REDUCER_ATOM,
    );
    await loadExtensionLocales([...extensions, ...activeExtensions]);
  } catch (e) {
    LOGGER.msg(`Failed to read package locales: ${e}`).error();
  }
}

// Selections apply in order, each after the package texts of its language are read.
let switching = Promise.resolve();

export default function LanguageSelect() {
  const languages = useAtomValue(AVAILABLE_LANGUAGES_ATOM);
  const [lang, setLang] = useAtom(LANGUAGE_ATOM);

  return (
    <div className="language-select-container">
      <div className="d-flex align-items-stretch">
        <div className="d-flex dark-dropdown ps-3 pe-2">
          <SvgHelper
            href={`${translateIcon}#translate`}
            title="select.language"
          />
        </div>
        <select
          className="dark-dropdown"
          value={lang}
          onChange={(event) => {
            const buttonTarget = event.target as HTMLSelectElement;
            const language = buttonTarget.value;
            if (language) {
              selectExtensionLanguage(language);
              switching = switching.then(readPackageLocales).then(() =>
                // prevents flickering, buy updating in the background
                startTransition(() => {
                  setLang(language);
                }),
              );
            }
          }}
        >
          {Object.entries(languages).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
