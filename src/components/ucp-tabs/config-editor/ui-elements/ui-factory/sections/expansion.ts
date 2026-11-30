import { atom, useAtomValue, useSetAtom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { useMemo } from 'react';
import { SEARCH_QUERY_ATOM } from './search';

/** Opened customisation sections of this session, by section id. Search results keep their own entries. */
const SECTION_EXPANSION_ATOM = atom<Record<string, boolean>>({});

const SEARCHING_ATOM = atom((get) => get(SEARCH_QUERY_ATOM).length > 0);

function sectionKey(id: string, searching: boolean) {
  return searching ? `search:${id}` : id;
}

/** Sections start closed; while searching they start open. */
export function useSectionExpansion(id: string) {
  const searching = useAtomValue(SEARCHING_ATOM);
  const key = sectionKey(id, searching);
  const stored = useAtomValue(
    useMemo(() => selectAtom(SECTION_EXPANSION_ATOM, (all) => all[key]), [key]),
  );
  const setExpansion = useSetAtom(SECTION_EXPANSION_ATOM);
  const expanded = stored ?? searching;
  return {
    expanded,
    toggle: () => setExpansion((all) => ({ ...all, [key]: !expanded })),
  };
}

/** Opens a section with its parents and scrolls to it; ids run from the top level down. */
export function useOpenSection() {
  const searching = useAtomValue(SEARCHING_ATOM);
  const setExpansion = useSetAtom(SECTION_EXPANSION_ATOM);
  return (ids: string[]) => {
    setExpansion((all) => ({
      ...all,
      ...Object.fromEntries(ids.map((id) => [sectionKey(id, searching), true])),
    }));
    requestAnimationFrame(() => {
      const section = document.getElementById(ids[ids.length - 1]);
      const scroller = section?.closest('.config-container__content');
      if (!section || !scroller) return;
      // Only the options scroller moves; scrollIntoView would also scroll the tab.
      scroller.scrollTop +=
        section.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top -
        scroller.clientTop;
    });
  };
}
