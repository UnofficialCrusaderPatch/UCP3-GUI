import { atom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import {
  DisplayConfigElement,
  Extension,
} from '../../../../../../config/ucp/common';
import { applyCategoryBasedSort } from '../../../../../../config/ucp/extension-util';
import { changeLocale } from '../../../../../../function/extensions/locale/locale';
import { EXTENSION_STATE_REDUCER_ATOM } from '../../../../../../function/extensions/state/state';
import { LANGUAGE_ATOM } from '../../../../../../function/gui-settings/settings';
import { GUI_TEXTS_ATOM } from '../../../../../../localization/localization';

const ACTIVE_EXTENSIONS_ATOM = selectAtom(
  EXTENSION_STATE_REDUCER_ATOM,
  (state) => state.activeExtensions,
);

/** GUI keys holding category names that extensions share, e.g. `{{ai}}`. */
const SHARED_CATEGORY_PREFIX = 'config.category.';

/** The extension's texts in `language`, English where it lacks a key. */
function extensionTexts({ locales = {} }: Extension, language: string) {
  return { ...locales.en, ...locales[language] };
}

/** The extensions that own the options in `element`, named by their url prefixes. */
function owners(element: unknown, found = new Set<string>()) {
  const { url, children } = element as { url?: unknown; children?: unknown };
  if (typeof url === 'string') found.add(url.split('.')[0]);
  if (Array.isArray(children)) children.forEach((c) => owners(c, found));
  return found;
}

/**
 * Resolves each `{{key}}` in the texts of the extension that owns the option,
 * then of the extension that declares it, then in the GUI's shared category names.
 */
// eslint-disable-next-line import/prefer-default-export
export const LOCALIZED_UI_OPTION_ENTRIES_ATOM = atom<DisplayConfigElement[]>(
  (get) => {
    const extensions = get(ACTIVE_EXTENSIONS_ATOM);
    const language = get(LANGUAGE_ATOM);

    const shared = Object.fromEntries(
      Object.entries(get(GUI_TEXTS_ATOM))
        .filter(([key]) => key.startsWith(SHARED_CATEGORY_PREFIX))
        .map(([key, text]) => [key.slice(SHARED_CATEGORY_PREFIX.length), text]),
    );
    const texts = new Map(
      extensions.map((e) => [e.name, extensionTexts(e, language)]),
    );

    const uiCollection = extensions.flatMap((e) => {
      const declared = { ...shared, ...texts.get(e.name) };
      return e.ui.map((element) =>
        changeLocale(
          [...owners(element)]
            .filter((owner) => owner !== e.name)
            .reduce((t, owner) => ({ ...t, ...texts.get(owner) }), declared),
          element,
        ),
      );
    });

    return applyCategoryBasedSort(uiCollection).filter(
      (o: DisplayConfigElement) => o.hidden === undefined || o.hidden === false,
    );
  },
);
