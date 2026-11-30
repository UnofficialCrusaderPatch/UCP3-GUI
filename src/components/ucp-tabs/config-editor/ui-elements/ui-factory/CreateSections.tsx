import { ReactElement } from 'react';
import { useAtomValue } from 'jotai';
import CreateSection from './CreateSection';
import sanitizeID from '../sanitize-id';
import { useMessage } from '../../../../general/message';
import { LOCALIZED_UI_HIERARCHICAL_ATOM } from './sections/filter';
import { LOCALIZED_UI_OPTION_ENTRIES_ATOM } from './sections/localized-options';

function CreateSections(args: { readonly?: boolean }): ReactElement | null {
  const optionEntries = useAtomValue(LOCALIZED_UI_OPTION_ENTRIES_ATOM);
  const definition = useAtomValue(LOCALIZED_UI_HIERARCHICAL_ATOM);
  const localize = useMessage();
  const { readonly } = args;

  if (optionEntries.length === 0) {
    return null;
  }

  const children = Object.keys(definition.sections).map((key) => {
    const id = sanitizeID(`config-${key}`);
    return (
      <CreateSection
        key={id}
        level={1}
        header={key}
        contents={definition.sections[key]}
        identifier={id}
        readonly={readonly === true}
      />
    );
  });

  // https://getbootstrap.com/docs/5.0/components/scrollspy/#list-item-4
  return (
    <div
      // data-bs-spy="scroll"
      // data-bs-target="#config-navbar"
      // data-bs-offset="0"
      // // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      // tabIndex={0}
      id="config-sections"
    >
      {definition.elements.length > 0 && (
        <CreateSection
          level={1}
          header={localize('config.general')}
          contents={{ elements: definition.elements, sections: {} }}
          identifier="config-general"
          readonly={readonly === true}
        />
      )}
      <div>{children}</div>
    </div>
  );
}

export default CreateSections;
