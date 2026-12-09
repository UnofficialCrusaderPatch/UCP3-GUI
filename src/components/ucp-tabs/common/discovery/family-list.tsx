/* eslint-disable react/require-default-props */
import { ReactNode } from 'react';
import { atom, useAtom } from 'jotai';
import {
  FamilyItem,
  groupFamilies,
} from '../../../../function/content/discovery/metadata';
import { useMessage } from '../../../general/message';

const EXPANSION = atom<Record<string, boolean>>({});

export type FamilyRow = {
  displayName: string;
  selected: boolean;
  /** Ids whose install progress the row shows, when not only its own. */
  progress?: string[];
};

export function familyRowName(family: string, configuration: string) {
  return family === configuration ? family : `${family}: ${configuration}`;
}

export function FamilyList<T extends FamilyItem>(props: {
  items: T[];
  available: T[];
  scope: string;
  searching: boolean;
  render: (item: T, familyToggle?: ReactNode, row?: FamilyRow) => ReactNode;
  label: (item: T) => string;
  familyLabel?: (family: string, root: T) => string;
  configurationLabel?: (family: string, item: T) => string;
  selected?: T[];
  activation?: boolean;
  /** Whether a module's row stands for the family named after it. */
  heads?: (item: T) => boolean;
  /** Other versions of an item's name, listed under its row. */
  versions?: (item: T) => T[];
}) {
  const {
    items,
    available,
    scope,
    searching,
    render,
    label,
    activation,
    selected,
    familyLabel,
    configurationLabel,
    heads,
    versions,
  } = props;
  const [expansion, setExpansion] = useAtom(EXPANSION);
  const localize = useMessage();
  // A root used as search context must still belong to this activation pane.
  // Otherwise an inactive preset can masquerade as an active child (and vice versa).
  const { groups, ungrouped } = groupFamilies(
    items,
    available.filter(
      (item) =>
        selected !== undefined ||
        activation === undefined ||
        item.active === activation,
    ),
  );
  const hasMembers = (group: { id: string; root: T }) =>
    available.some(
      (item) =>
        item.name !== group.root.name &&
        item.family?.some((family) => family.name === group.id),
    );
  const offered = (group: { id: string; root: T }) =>
    group.root.family?.find((family) => family.name === group.id)?.default;
  // The module's row shows the default member it activates with.
  const head = new Map(
    groups
      .filter(
        (group) =>
          hasMembers(group) &&
          group.members.some((item) => item.name === offered(group)),
      )
      .flatMap((group) => {
        const module = items.find(
          (item) => item.name === group.id && heads?.(item),
        );
        return module ? [[group.id, module] as const] : [];
      }),
  );
  const headIds = new Set([...head.values()].map((item) => item.id));
  const positions = new Map(items.map((item, index) => [item.id, index]));
  const position = (entry: { id: string; root: T; members: T[] }) =>
    Math.min(
      ...[entry.root, ...entry.members, head.get(entry.id)].map(
        (item) => (item && positions.get(item.id)) ?? Infinity,
      ),
    );
  const toggle = (key: string, expanded: boolean, help: string) => (
    <button
      type="button"
      className="minimal-button discovery-family-toggle"
      aria-expanded={expanded}
      aria-label={help}
      onClick={(event) => {
        event.stopPropagation();
        setExpansion({ ...expansion, [key]: !expanded });
      }}
    >
      {expanded ? '▾' : '▸'}
    </button>
  );
  const versionRows = (item: T, row?: FamilyRow) =>
    versions?.(item).map((version) => (
      <div key={version.id}>
        {render(version, undefined, row && { ...row, progress: undefined })}
      </div>
    ));
  // A row with other versions opens them with the family toggle; a family row's
  // own toggle already opens a list, so its versions lead that list.
  const row = (key: string, item: T, familyRow?: FamilyRow) => {
    const versionKey = `${key}:versions:${item.name}`;
    const expanded = expansion[versionKey] ?? false;
    return versions?.(item).length ? (
      <>
        {render(
          item,
          toggle(
            versionKey,
            expanded,
            localize({
              key: expanded
                ? 'discovery.versions.collapse'
                : 'discovery.versions.expand',
              args: { name: label(item) },
            }),
          ),
          familyRow,
        )}
        {expanded && (
          <div className="discovery-family-members">
            {versionRows(item, familyRow)}
          </div>
        )}
      </>
    ) : (
      render(item, undefined, familyRow)
    );
  };
  const entries = [
    ...groups,
    ...ungrouped
      .filter((root) => !headIds.has(root.id))
      .map((root) => ({
        id: `flat:${root.id}`,
        root,
        members: [] as T[],
        contextual: false,
      })),
  ].sort((left, right) => position(left) - position(right));
  return (
    <>
      {entries.map((group) => {
        const key = `${scope}:${searching ? 'search:' : ''}${group.id}`;
        const expanded = expansion[key] ?? searching;
        if (group.id.startsWith('flat:') || !hasMembers(group))
          return selected && group.root.active ? null : (
            <div key={key}>{row(key, group.root)}</div>
          );
        const choice = selected?.find((item) =>
          item.family?.some((family) => family.name === group.id),
        );
        const shown =
          choice ??
          group.members.find((item) => item.name === offered(group)) ??
          group.root;
        const familyName =
          familyLabel?.(group.id, group.root) ?? label(group.root);
        const displayName = familyRowName(
          familyName,
          configurationLabel?.(group.id, shown) ?? label(shown),
        );
        const choices = [group.root, ...group.members].filter(
          (item) => head.has(group.id) || item.id !== shown.id,
        );
        // A module's header installs its family at once and shows its progress.
        const header = head.get(group.id);
        const progress = header && [header, ...choices].map(({ id }) => id);
        return (
          <div key={key} className="discovery-family">
            <div className="discovery-family-root">
              {render(
                header ?? shown,
                toggle(
                  key,
                  expanded,
                  localize({
                    key: expanded ? 'discovery.collapse' : 'discovery.expand',
                    args: { name: familyName },
                  }),
                ),
                { displayName, selected: choice !== undefined, progress },
              )}
            </div>
            {expanded && (
              <div className="discovery-family-members">
                {versionRows(header ?? shown, {
                  displayName: header
                    ? label(header)
                    : (configurationLabel?.(group.id, shown) ?? label(shown)),
                  selected: false,
                })}
                {choices.map((item) => (
                  <div key={item.id}>
                    {row(key, item, {
                      displayName:
                        configurationLabel?.(group.id, item) ?? label(item),
                      selected: false,
                      progress: progress && [],
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
