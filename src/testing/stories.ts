import { createElement } from 'react';
import { Provider, createStore } from 'jotai';
import { expect, screen, waitFor } from 'storybook/test';
import { parse } from 'yaml';
// eslint-disable-next-line import/no-unresolved
import optionsYml from '../../tests/sample-data/data-1/ucp/modules/ucp-2.15.0/options.yml?raw';
// eslint-disable-next-line import/no-unresolved
import enYml from '../../tests/sample-data/data-1/ucp/modules/ucp-2.15.0/locale/en.yml?raw';
// eslint-disable-next-line import/no-unresolved
import arYml from '../../tests/sample-data/data-1/ucp/modules/ucp-2.15.0/locale/ar.yml?raw';
import { DisplayConfigElement } from '../config/ucp/common';
import { changeLocale } from '../function/extensions/locale/locale';
import {
  CONFIGURATION_FULL_REDUCER_ATOM,
  CONFIGURATION_TOUCHED_REDUCER_ATOM,
  CONFIGURATION_USER_REDUCER_ATOM,
} from '../function/configuration/state';
import { CONFIGURATION_DEFAULTS_REDUCER_ATOM } from '../function/configuration/derived-state';
import { getStore } from '../hooks/jotai/base';
import { ModalWindow } from '../components/modals/abstract-modal';

const LOCALES = { en: enYml, ar: arYml };

function findByUrl(
  elements: DisplayConfigElement[],
  url: string,
): DisplayConfigElement | undefined {
  return elements.reduce<DisplayConfigElement | undefined>(
    (found, element) =>
      found ??
      ((element as { url?: string }).url === url
        ? element
        : findByUrl(
            (element as { children?: DisplayConfigElement[] }).children ?? [],
            url,
          )),
    undefined,
  );
}

/** A localized option of the UCP 2 sample module, found by its URL. */
export function ucp2Option<T extends DisplayConfigElement>(
  url: string,
  locale: keyof typeof LOCALES = 'en',
) {
  const texts = Object.fromEntries(
    Object.entries(parse(LOCALES[locale]) as Record<string, string>).map(
      ([key, text]) => [key.toLowerCase(), text],
    ),
  );
  const option = findByUrl(parse(optionsYml).options, url);
  if (!option) throw Error(`no sample option ${url}`);
  return changeLocale(texts, option) as T;
}

/** The configuration a story's store holds for one setting. */
export function storedSetting(
  store: ReturnType<typeof createStore>,
  url: string,
) {
  return {
    user: store.get(CONFIGURATION_USER_REDUCER_ATOM)[url],
    full: store.get(CONFIGURATION_FULL_REDUCER_ATOM)[url],
    touched: store.get(CONFIGURATION_TOUCHED_REDUCER_ATOM)[url],
    defined: store.get(CONFIGURATION_DEFAULTS_REDUCER_ATOM)[url],
  };
}

/** The application's modal slot. Modals open in the default store. */
export function modalSlot() {
  return createElement(
    Provider,
    { store: getStore() },
    createElement(ModalWindow),
  );
}

/** Waits until the dialog is gone and `registerModal` freed the slot (500 ms). */
export async function modalClosed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await new Promise((resolve) => {
    setTimeout(resolve, 600);
  });
}
