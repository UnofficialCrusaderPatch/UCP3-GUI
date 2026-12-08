import { useEffect, useMemo } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { rcompare, valid } from 'semver';
import { ExclamationCircleFill } from 'react-bootstrap-icons';
import { ContentManagerToolbar } from './content-manager-toolbar';
import { ContentElementView } from './content-element/content-element-view';
import {
  COMPLETED_CONTENT_ELEMENTS_ATOM,
  CONTENT_FILTERS_ATOM,
  CONTENT_INTERFACE_STATE_ATOM,
  CONTENT_STORE_ATOM,
  CONTENT_ELEMENTS_ATOM,
  filteredContentElementsAtom,
  LAST_CLICKED_CONTENT_ATOM,
  REMOVAL_CHECKS_WARMUP_ATOM,
  SINGLE_CONTENT_SELECTION_ATOM,
} from './state/atoms';
import { DescriptionPages } from '../../markdown/description-pages';
import Logger from '../../../util/scripts/logging';
import { SELECTED_CONTENT_DESCRIPTION_ATOM } from './description/fetching';
import { inlineDescription } from '../../../function/content/discovery/descriptions';
import { ContentFilterButton } from './buttons/filter-button';
import { createExtensionID } from '../../../function/global/constants/extension-id';
import Message, { useMessage } from '../../general/message';
import {
  LANGUAGE_ATOM,
  STORE_SHOW_ALL_EXTENSION_TYPES_ATOM,
} from '../../../function/gui-settings/settings';
import { packageFamilyLabel } from '../../../function/content/discovery/tag-localization';
import {
  DiscoverySearch,
  DiscoveryFilterButton,
} from '../common/discovery/discovery-toolbar';
import { FamilyList } from '../common/discovery/family-list';
import { useDiscovery } from '../common/discovery/use-discovery';
import { ContentElement } from '../../../function/content/types/content-element';
import githubRepositoryUrl from '../../../function/content/store/repository';
import { getStore } from '../../../hooks/jotai/base';
import { moduleFamilyDefault } from '../../../function/extensions/dependency-management/families';

const LOGGER = new Logger('content-manager.tsx');

// eslint-disable-next-line react/prop-types, @typescript-eslint/no-explicit-any
function StatusElement({ children }: { children: any }) {
  return (
    <div
      className="extension-element"
      style={{ overflowWrap: 'anywhere', display: 'block' }}
    >
      {children}
    </div>
  );
}

/** One entry per name, newest version first, in the order the names first appear. */
function byName(elements: ContentElement[]) {
  const names = new Map<string, ContentElement[]>();
  elements.forEach((element) =>
    names.set(element.definition.name, [
      ...(names.get(element.definition.name) ?? []),
      element,
    ]),
  );
  return [...names.values()].map((versions) =>
    versions.sort((a, b) =>
      valid(a.definition.version) && valid(b.definition.version)
        ? rcompare(a.definition.version, b.definition.version)
        : 0,
    ),
  );
}

/* eslint-disable import/prefer-default-export */
export function ContentManager() {
  // Removal checks run in the background for each install state
  useEffect(() => getStore().sub(REMOVAL_CHECKS_WARMUP_ATOM, () => {}), []);
  const [shownTypes, setShownTypes] = useAtom(
    STORE_SHOW_ALL_EXTENSION_TYPES_ATOM,
  );
  const [contentFilters, setContentFilters] = useAtom(CONTENT_FILTERS_ATOM);
  const allElements = useAtomValue(CONTENT_ELEMENTS_ATOM);
  const language = useAtomValue(LANGUAGE_ATOM);
  const filteredElements = useAtomValue(filteredContentElementsAtom);
  const discovery = useDiscovery(allElements, contentFilters);
  const familyModules = useMemo(
    () =>
      new Set(
        allElements
          .filter((element) => moduleFamilyDefault(element, allElements))
          .map(createExtensionID),
      ),
    [allElements],
  );
  const item = (content: ContentElement) => ({
    id: createExtensionID(content),
    name: content.definition.name,
    family: content.definition.family,
    content,
  });
  const visibleVersions = byName(
    filteredElements
      .filter((element) => discovery.results.has(createExtensionID(element)))
      .sort(
        (a, b) =>
          discovery.results.get(createExtensionID(b))!.score -
          discovery.results.get(createExtensionID(a))!.score,
      ),
  );
  const visible = visibleVersions.map(([newest]) => newest);
  const olderVersions = new Map(
    visibleVersions.map(([newest, ...older]) => [
      createExtensionID(newest),
      older.map(item),
    ]),
  );
  const interfaceState = useAtomValue(CONTENT_INTERFACE_STATE_ATOM);

  const [{ isPending, isError, isPaused, isFetching, error }] =
    useAtom(CONTENT_STORE_ATOM);

  const [
    {
      data: descriptionData,
      isError: descriptionIsError,
      error: descriptionError,
    },
  ] = useAtom(SELECTED_CONTENT_DESCRIPTION_ATOM);

  let msg = <div className="extension-element" />;

  if (isFetching || isPaused) {
    /* todo:locale: */
    msg = (
      <StatusElement>
        <Message message="store.fetching.connection" />
      </StatusElement>
    );
  } else if (isPending)
    msg = (
      <StatusElement>
        <Message message="store.loading" />
      </StatusElement>
    );

  if (isError && error !== null) {
    msg = (
      <StatusElement>
        <strong>
          <Message message="store.fetching.failed" />
        </strong>
        <br />
        <br />
        {error.toString()}
      </StatusElement>
    );
  }

  const elements = (
    <FamilyList
      items={visible.map(item)}
      available={byName(
        allElements.filter((element) =>
          shownTypes.includes(element.definition.type),
        ),
      ).map(([newest]) => item(newest))}
      scope="store"
      heads={({ id }) => familyModules.has(id)}
      versions={({ id }) => olderVersions.get(id) ?? []}
      searching={Boolean(
        contentFilters.search.trim() || contentFilters.tags.length,
      )}
      label={(entry) => entry.content.definition['display-name'] || entry.name}
      familyLabel={(family, entry) =>
        packageFamilyLabel(entry.content, family, language) ??
        entry.content.definition['display-name'] ??
        family
      }
      configurationLabel={(family, entry) =>
        packageFamilyLabel(
          entry.content,
          `${family}.configuration`,
          language,
        ) ??
        entry.content.definition['display-name'] ??
        entry.name
      }
      render={(entry, familyToggle, familyRow) => (
        <ContentElementView
          data={entry.content}
          familyToggle={familyToggle}
          displayName={familyRow?.displayName}
          progressIds={familyRow?.progress}
        />
      )}
    />
  );

  const singleSelection = useAtomValue(SINGLE_CONTENT_SELECTION_ATOM);
  // const lastSelected = useAtomValue(SINGLE_CONTENT_SELECTION_ATOM);
  const lastClicked = useAtomValue(LAST_CLICKED_CONTENT_ATOM);
  const selected = lastClicked;
  const selectedRepository = githubRepositoryUrl(selected?.contents.source);
  let description = '';

  const localize = useMessage();

  if (selected && !descriptionIsError) {
    let size;
    if (selected.contents.package.length > 0) {
      size = selected.contents.package.at(0)!.size / 1000 / 1000;
    }

    // eslint-disable-next-line no-unsafe-optional-chaining
    const { author } = selected.definition;
    const headerSize =
      size === undefined || size === 0 || size === null
        ? '?'
        : `${Math.ceil(size)} MB`;
    const header = localize({
      key: 'store.selection.description.authorsize',
      args: {
        author,
        size: headerSize,
      },
    });
    description = `${header}  \n\n${descriptionData?.text ?? ''}`;
  } else if (interfaceState.selected.length === 0) {
    description = localize('store.selection.instruction');
  } else if (descriptionIsError && descriptionError !== null) {
    LOGGER.msg(
      (descriptionError === null ? '' : descriptionError).toString(),
    ).error();
    description = localize({
      key: 'store.selection.fetch.failed',
      args: {
        inline: inlineDescription(singleSelection, language),
      },
    });
  } else {
    description = localize('store.selection.unknown');
  }

  const completed = useAtomValue(COMPLETED_CONTENT_ELEMENTS_ATOM);

  let restartElement;
  if (completed.length > 0) {
    restartElement = (
      <div
        className="text-warning d-flex me-1"
        style={{ alignItems: 'center' }}
      >
        <ExclamationCircleFill />
        {/* todo:locale: */}
        <span className="ms-1">
          <Message message="extensions.reload.required.title" />
        </span>
      </div>
    );
  }

  return (
    <div className="flex-default extension-manager discovery-store">
      <div className="discovery-store-columns">
        <div className="discovery-store-column">
          <div className="w-100 d-flex flex-column gap-2">
            <div className="w-100 d-flex flex-row align-items-center">
              <h4 className="extension-manager-control__box__header__headline">
                <Message message="store.content.online" />
              </h4>
              <div className="extension-manager-control__box__header__buttons">
                {restartElement}
                <DiscoveryFilterButton
                  filter={contentFilters}
                  onChange={setContentFilters}
                  tags={discovery.tags}
                  excludeModules={!shownTypes.includes('module')}
                  onExcludeModules={(exclude) =>
                    setShownTypes(exclude ? ['plugin'] : ['module', 'plugin'])
                  }
                />
                <ContentFilterButton />
              </div>
            </div>
          </div>
          <div className="parchment-box discovery-store-list">
            {msg}
            {elements}
            {!visible.length && !isPending && !discovery.pending && (
              <div className="discovery-empty">
                <Message message="discovery.empty" />
              </div>
            )}
          </div>
          <DiscoverySearch
            filter={contentFilters}
            onChange={setContentFilters}
            pending={discovery.pending}
            incomplete={discovery.incomplete}
          />
        </div>
        <div className="discovery-store-column">
          <div className="w-100 d-flex flex-row align-items-center">
            <h4 className="extension-manager-control__box__header__headline">
              <Message message="store.content.description" />
            </h4>
          </div>
          <div className="discovery-store-details">
            {selected && (
              <div className="discovery-selection-label">
                {selected.definition['display-name'] ||
                  selected.definition.name}{' '}
                {selected.definition.version}
                {selectedRepository && (
                  <>
                    {' · '}
                    <a
                      href={selectedRepository}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {selectedRepository.slice('https://'.length)}
                    </a>
                  </>
                )}
              </div>
            )}
            <div
              className="parchment-box extension-manager-list text-dark"
              style={{ padding: '10px 10px' }}
            >
              <DescriptionPages extension={selected?.extension}>
                {description}
              </DescriptionPages>
            </div>
            <ContentManagerToolbar />
          </div>
        </div>
      </div>
    </div>
  );
}
