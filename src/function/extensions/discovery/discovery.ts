// eslint-disable-next-line max-classes-per-file
import { basename } from '@tauri-apps/api/path';
import installedCapabilities from '../../content/discovery/installed-metadata';
import { onFsExists } from '../../../tauri/tauri-files';
import {
  ConfigEntry,
  ConfigFile,
  Definition,
  Extension,
} from '../../../config/ucp/common';
import Logger from '../../../util/scripts/logging';
import { showModalOk } from '../../../components/modals/modal-ok';
import { ExtensionHandle } from '../handles/extension-handle';
import { getStore } from '../../../hooks/jotai/base';
import { parseConfigEntries } from './parse-config-entries';
import { readUISpec, readConfig, readLocales } from './io';
import { getExtensionHandles } from './extension-handles';
import { attachExtensionInformationToDisplayConfigElement } from './components/ui';
import { createIO } from './components/io';
import { validateDefinition } from './components/definition';
import { TranslationDB } from './translation';
import { AVAILABLE_LANGUAGES_ATOM } from '../../../localization/localization';
import { withAcceptedFamilies } from '../dependency-management/families';
import { LANGUAGE_ATOM } from '../../gui-settings/settings';

export const LOGGER = new Logger('discovery.ts');

/** GUI languages selected this session; discovery reads them too. */
const SELECTED_LANGUAGES = new Set<string>();
/** Languages already read into an extension's locales. */
const READ_LANGUAGES = new WeakMap<TranslationDB, Set<string>>();

/** Locale languages to read: the GUI language, its base language, English, and the selected ones. */
async function localeLanguages() {
  const language = getStore().get(LANGUAGE_ATOM);
  const wanted = new Set([
    ...SELECTED_LANGUAGES,
    language,
    language.split('-')[0],
    'en',
  ]);
  return Object.keys(await getStore().get(AVAILABLE_LANGUAGES_ATOM)).filter(
    (available) => wanted.has(available),
  );
}

export function selectExtensionLanguage(language: string) {
  SELECTED_LANGUAGES.add(language);
}

/** Reads the locale languages that `extensions` were discovered without. */
export async function loadExtensionLocales(extensions: Extension[]) {
  const languages = await localeLanguages();
  await Promise.all(
    extensions.map(async (ext) => {
      const read = READ_LANGUAGES.get(ext.locales) ?? new Set<string>();
      const missing = languages.filter((language) => !read.has(language));
      if (missing.length === 0) return;
      missing.forEach((language) => read.add(language));
      READ_LANGUAGES.set(ext.locales, read);
      try {
        Object.assign(
          ext.locales,
          await ext.io.handle((eh) => readLocales(eh, ext.name, missing)),
        );
      } catch (e) {
        LOGGER.msg(`Failed to read locales of ${ext.name}: ${e}`).error();
      }
    }),
  );
}

type ExtensionLoadResult = {
  status: 'ok' | 'warning' | 'error';
  messages: string[];
  content: Extension | undefined;
  handle: ExtensionHandle;
};

function checkVersionEquality(eh: ExtensionHandle, version: string) {
  if (eh.path.toLocaleLowerCase().endsWith(`-${version}`)) {
    return true;
  }
  if (eh.path.toLocaleLowerCase().endsWith(`-${version}.zip`)) {
    return true;
  }
  if (eh.path.toLocaleLowerCase().endsWith(`-${version}/`)) {
    return true;
  }
  if (eh.path.toLocaleLowerCase().endsWith(`-${version}\\`)) {
    return true;
  }
  return false;
}

async function checkFullEquality(
  eh: ExtensionHandle,
  name: string,
  version: string,
) {
  const target = `${name}-${version}`;
  const base = await basename(eh.path);

  return base === `${target}` || base === `${target}.zip`;
}

export async function discoverExtensions(
  gameFolder: string,
  mode?: 'Release' | 'Developer',
): Promise<Extension[]> {
  LOGGER.msg('Discovering extensions').info();

  if (!(await onFsExists(`${gameFolder}/ucp`))) {
    return [];
  }

  const ehs = await getExtensionHandles(`${gameFolder}/ucp`, mode);

  const extensionDiscoveryResults = await Promise.all(
    ehs.map(async (eh) => {
      const warnings: string[] = [];
      try {
        const definitionValidationResult = await validateDefinition(eh);

        if (definitionValidationResult.status === 'warning') {
          definitionValidationResult.messages.forEach((msg) =>
            warnings.push(msg),
          );
        } else if (definitionValidationResult.status === 'error') {
          return {
            status: 'error',
            messages: definitionValidationResult.messages,
            content: undefined,
            handle: eh,
          } as ExtensionLoadResult;
        }

        const definition: Definition = definitionValidationResult.content!;

        const io = createIO(eh);

        const { name, version, type, meta, description } = definition;

        if (!checkVersionEquality(eh, version)) {
          return {
            status: 'error',
            messages: [
              ...warnings,
              `Version as defined in definition.yml (${version}) does not match file name version ${eh.path}`,
            ],
            content: undefined,
            handle: eh,
          } as ExtensionLoadResult;
        }

        if (!(await checkFullEquality(eh, name, version))) {
          return {
            status: 'error',
            messages: [
              ...warnings,
              `Extension as defined in definition.yml (${name}-${version}) does not match file name ${eh.path}`,
            ],
            content: undefined,
            handle: eh,
          } as ExtensionLoadResult;
        }

        if (definition['display-name'] === undefined) {
          definition['display-name'] = definition.name;
        }

        const ext = {
          meta,
          description,
          name,
          version,
          type,
          definition,
          io,
          ui: [] as { [key: string]: unknown }[],
          locales: {} as TranslationDB,
          config: {} as ConfigFile,
          configEntries: {} as {
            [key: string]: ConfigEntry;
          },
        } as Extension;

        const uiRaw = await readUISpec(eh);
        ext.ui = (uiRaw || {}).options || [];

        const languages = await localeLanguages();
        ext.locales = await readLocales(eh, ext.name, languages);
        READ_LANGUAGES.set(ext.locales, new Set(languages));
        ext.config = await readConfig(eh);

        const parseConfigEntriesResult = parseConfigEntries(ext.config);

        if (parseConfigEntriesResult.status !== 'ok') {
          const msg = `Warnings for config of ${ext.name}:\n${parseConfigEntriesResult.warnings.join('\n')}`;
          warnings.push(msg);
          LOGGER.msg(msg).warn();
        }

        ext.configEntries = parseConfigEntriesResult.configEntries;

        // Facts describe this installed version, not another member of its family.
        definition.capabilities = await installedCapabilities(
          eh,
          Object.keys(ext.configEntries).length > 0,
          ext.ui.length > 0,
        );

        ext.ui.forEach((v) =>
          attachExtensionInformationToDisplayConfigElement(ext, v),
        );

        eh.close();

        if (warnings.length > 0) {
          return {
            status: 'warning',
            content: ext as Extension,
            messages: warnings,
            handle: eh,
          } as ExtensionLoadResult;
        }

        return {
          status: 'ok',
          content: ext as Extension,
          messages: [] as string[],
          handle: eh,
        } as ExtensionLoadResult;
      } catch (e: any) {
        LOGGER.msg(e).error();
        return {
          status: 'error',
          content: undefined,
          messages: [...warnings, e.toString()],
          handle: eh,
        } as ExtensionLoadResult;
      }
    }),
  );

  const extensionsByID: { [id: string]: Extension } = {};

  const extensions: Extension[] = extensionDiscoveryResults
    .filter((edr) => edr.status !== 'error' && edr.content !== undefined)
    .map((edr) => edr.content) as Extension[];

  const extensionsWithErrors = extensionDiscoveryResults
    .filter((edr) => edr.status === 'error')
    .map((elr) => {
      const { path } = elr.handle;
      const reportedPath = `ucp/${path.split('/ucp/')[1]}`;
      return `${reportedPath}:\n${elr.messages.join('\n')}`;
    });

  if (extensionsWithErrors.length > 0) {
    showModalOk({
      title: 'extensions.discovery.error.title',
      message: {
        key: 'extensions.discovery.error.message',
        args: {
          errors: extensionsWithErrors.join('\n\n'),
        },
      },
    });
  }

  const extensionsWithWarnings = extensionDiscoveryResults
    .filter((edr) => edr.status === 'warning')
    .map((elr) => {
      const { path } = elr.handle;
      const reportedPath = `ucp/${path.split('/ucp/')[1]}`;
      return `${reportedPath}:\n${elr.messages.join('\n')}`;
    });

  LOGGER.msg(extensionsWithWarnings.join('\n\n')).warn();

  // Family IDs belong to their root plugin; drop memberships the root does not accept.
  const families = withAcceptedFamilies(extensions);
  if (families.warnings.length) LOGGER.msg(families.warnings.join('\n')).warn();
  const ownedExtensions = families.items;

  // Should not happen anymore
  ownedExtensions.forEach((e) => {
    const id = `${e.name}@${e.version}`;
    if (extensionsByID[id] !== undefined) {
      throw Error(
        `Duplicate extension detected (as per definition.yml): ${id}. Please fix the issue in the ucp folder and then refresh this GUI.`,
      );
    }
    extensionsByID[id] = e;
  });

  return ownedExtensions;
}
