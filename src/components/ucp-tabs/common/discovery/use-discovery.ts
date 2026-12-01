import { useMemo } from 'react';
import { useQueries, UseQueryResult } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { ContentElement } from '../../../../function/content/types/content-element';
import {
  descriptionQuery,
  inlineDescription,
  ResolvedDescription,
} from '../../../../function/content/discovery/descriptions';
import {
  discoveryTags,
  normalizeFamilies,
} from '../../../../function/content/discovery/metadata';
import {
  createDiscoverySearch,
  DiscoveryFilter,
} from '../../../../function/content/discovery/search';
import { LANGUAGE_ATOM } from '../../../../function/gui-settings/settings';
import { createExtensionID } from '../../../../function/global/constants/extension-id';
import { useMessage } from '../../../general/message';
import packageTagLabel, {
  packageFamilyLabel,
} from '../../../../function/content/discovery/tag-localization';

const KNOWN_TAGS = [
  'ai',
  'aiv',
  'aic',
  'aia',
  'balance',
  'bugfixes',
  'code',
  'config',
  'maps',
  'modpack',
  'scenarios',
  'sounds',
  'textures',
  'tools',
  'behavior',
  'economy',
  'interface',
  'multiplayer',
  'replay',
  'files',
  'options',
  'family',
  'plugin',
  'module',
];

const combineDescriptions = (
  results: UseQueryResult<ResolvedDescription>[],
) => ({
  data: results.map((result) => result.data),
  pending: results.filter((result) => result.isPending).length,
  incomplete: results.filter(
    (result) => result.isError || result.data?.incomplete,
  ).length,
});

type Localize = ReturnType<typeof useMessage>;

function createDiscovery(
  elements: ContentElement[],
  language: string,
  localize: Localize,
) {
  const documents = elements.map((element) => {
    const tags = discoveryTags(element.definition, element.definition.type);
    const tagLabels = Object.fromEntries(
      tags.map((tag) => [tag, packageTagLabel(element, tag, language)]),
    );
    return {
      id: createExtensionID(element),
      name: element.definition.name,
      displayName:
        element.definition['display-name'] || element.definition.name,
      description: inlineDescription(element, language),
      tags,
      tagLabels,
      tagText: [
        tags
          .map(
            (tag) =>
              `${tag} ${tagLabels[tag] ?? ''} ${KNOWN_TAGS.includes(tag) ? localize(`discovery.tag.${tag}`) : ''}`,
          )
          .join(' '),
        ...normalizeFamilies(element.definition.family).map(
          ({ name }) =>
            `${name} ${packageFamilyLabel(element, name, language) ?? ''} ${packageFamilyLabel(element, `${name}.configuration`, language) ?? ''}`,
        ),
      ].join(' '),
    };
  });
  const tags = [...new Set(documents.flatMap((doc) => doc.tags))]
    .map((tag) => ({
      value: tag,
      label: KNOWN_TAGS.includes(tag)
        ? localize(`discovery.tag.${tag}`)
        : (documents
            .map((doc) => doc.tagLabels[tag])
            .filter((label): label is string => !!label)
            .sort()[0] ?? tag),
    }))
    .sort((left, right) =>
      left.label.localeCompare(
        right.label,
        language === 'ch' ? 'zh' : language,
      ),
    );
  return { search: createDiscoverySearch(documents, language), tags };
}

// Content and Store pass the same inventory array and share one discovery.
const discoveries = new WeakMap<
  ContentElement[],
  {
    language: string;
    localize: Localize;
    discovery: ReturnType<typeof createDiscovery>;
  }
>();

function sharedDiscovery(
  elements: ContentElement[],
  language: string,
  localize: Localize,
) {
  const cached = discoveries.get(elements);
  if (cached?.language === language && cached.localize === localize)
    return cached.discovery;
  const discovery = createDiscovery(elements, language, localize);
  discoveries.set(elements, { language, localize, discovery });
  return discovery;
}

// eslint-disable-next-line import/prefer-default-export
export function useDiscovery(
  elements: ContentElement[],
  filter: DiscoveryFilter,
) {
  const language = useAtomValue(LANGUAGE_ATOM);
  const localize = useMessage();
  const descriptions = useQueries({
    queries: elements.map((element) => descriptionQuery(element, language)),
    combine: combineDescriptions,
  });
  const { search, tags } = useMemo(
    () => sharedDiscovery(elements, language, localize),
    [elements, language, localize],
  );
  const results = useMemo(
    () =>
      search(
        filter,
        elements.map(
          (element, i) =>
            descriptions.data[i]?.text ?? inlineDescription(element, language),
        ),
      ),
    [search, filter, elements, descriptions.data, language],
  );
  return {
    results,
    tags,
    pending: descriptions.pending,
    incomplete: descriptions.incomplete,
  };
}
