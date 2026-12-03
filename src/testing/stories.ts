import { createStore } from 'jotai';
import type { StoryContext } from '@storybook/react-vite';
import {
  expect,
  mocked,
  screen,
  userEvent,
  waitFor,
  within,
} from 'storybook/test';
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
import { STATUS_BAR_MESSAGE_ATOM } from '../components/footer/footer';
import { sleep } from '../util/scripts/util';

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

/** An Apply button's caption text and whether its clean check mark shows. */
export function applyCaption(button: HTMLElement) {
  return {
    text: button.querySelector(
      ':scope > .ucp-button-variant-button-text.d-flex.align-items-center > .ms-auto.pe-4',
    )?.textContent,
    checkMark: !!button.querySelector('svg'),
  };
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

/** The element tree under `root` as indented `tag.class` lines, without text and transition classes. */
export function markupOutline(root: Element, depth = 0): string[] {
  return [
    `${'  '.repeat(depth)}${root.tagName.toLowerCase()}${[...root.classList]
      .filter((name) => name !== 'fade' && name !== 'show')
      .map((name) => `.${name}`)
      .join('')}`,
    ...[...root.children].flatMap((child) => markupOutline(child, depth + 1)),
  ];
}

/**
 * `beforeEach`: `getStore()` returns the story's store until the next story
 * starts. Modals open in that store, so a dialog left open by a failed story
 * stays out of later ones.
 */
export function storyIsDefaultStore({ loaded }: Pick<StoryContext, 'loaded'>) {
  mocked(getStore).mockReturnValue(loaded.store);
  return async () => {
    // `registerModal` frees the modal slot 500 ms after a dialog resolves.
    await sleep(600);
    mocked(getStore).mockReset();
  };
}

/** Waits until the dialog is gone. */
export async function modalClosed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

function selectorOf(element: Element | null, input: HTMLElement) {
  if (!element) return 'none';
  const forInput =
    element instanceof HTMLLabelElement && element.htmlFor === input.id
      ? '[for]'
      : '';
  return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${[
    ...element.classList,
  ]
    .map((name) => `.${name}`)
    .join('')}${forInput}`;
}

/** A checkbox's markup as `parent > input + next sibling`, with ids, classes and `[for]` on the label that names it. */
export function checkboxMarkup(input: HTMLElement) {
  return `${selectorOf(input.parentElement, input)} > ${selectorOf(input, input)} + ${selectorOf(input.nextElementSibling, input)}`;
}

/**
 * Checks a UCP 2 option frame under a disabled parent, with the setting saved
 * and touched: the header button folds the body out, and hovering shows the
 * parent hint and the Reset popover until the pointer leaves. Returns the frame.
 */
export async function expectLegacyFrame(
  canvasElement: HTMLElement,
  store: ReturnType<typeof createStore>,
  url: string,
) {
  const frame = canvasElement.querySelector<HTMLElement>('.ucp-accordion')!;
  const fold = frame.querySelector<HTMLElement>('.accordion-button')!;
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(fold);
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await waitFor(() =>
    expect(frame.querySelector('.accordion-collapse')).toHaveClass('show'),
  );
  store.set(CONFIGURATION_TOUCHED_REDUCER_ATOM, {
    type: 'set-multiple',
    value: { [url]: true },
  });
  await userEvent.hover(frame);
  await expect(store.get(STATUS_BAR_MESSAGE_ATOM)).toEqual({
    key: 'config.option.change.parent',
  });
  const canvas = within(canvasElement);
  await canvas.findByRole('button', { name: 'Reset' });
  await userEvent.unhover(frame);
  await expect(store.get(STATUS_BAR_MESSAGE_ATOM)).toBeUndefined();
  await waitFor(() =>
    expect(canvas.queryByRole('button', { name: 'Reset' })).toBeNull(),
  );
  return frame;
}
