import React from 'react';
import QualifierControl from './QualifierControl';
import { settingRoots } from '../../../../../function/configuration/qualifiers';

import type {
  DisplayConfigElement,
  SectionDescription,
} from '../../../../../config/ucp/common';

import CreateUIElement from './CreateUIElement';
import { useSectionExpansion } from './sections/expansion';

import sanitizeID from '../sanitize-id';

const HEADING_SIZES = ['fs-4', 'fs-5'];

function CreateSection(args: {
  level: number;
  header: string;
  contents: SectionDescription;
  identifier: string;
  readonly: boolean;
}) {
  const { level, identifier, header, contents, readonly } = args;
  const { expanded, toggle } = useSectionExpansion(identifier);
  const bodyId = `${identifier}-body`;

  const htmlHeader = React.createElement(
    `h${level + 1}`,
    {
      className: `config-section-heading ${HEADING_SIZES[level - 1] ?? 'fs-6'}`,
    },
    <button
      type="button"
      className="config-section-toggle"
      aria-expanded={expanded}
      aria-controls={bodyId}
      onClick={toggle}
    >
      {header}
    </button>,
  );

  return (
    <div
      id={identifier}
      className="ucp-accordion"
      style={{ paddingTop: `${(10 - level) * 0.1}rem` }}
    >
      <div className="qualifier-heading">
        <QualifierControl roots={settingRoots(contents)} disabled={readonly} />
        {htmlHeader}
      </div>
      {/* Controls only read configuration state, so a closed section mounts none. */}
      <div id={bodyId} hidden={!expanded}>
        {(expanded ? (contents.elements as DisplayConfigElement[]) : []).map(
          (el, index) => (
            <CreateUIElement
              // A GroupBox without url or name takes its first setting's url, so keys stay unique when search reorders.
              key={settingRoots(el)[0] || el.name || index}
              spec={el}
              disabled={readonly}
              className="pt-1"
            />
          ),
        )}
        {Object.keys(expanded ? contents.sections : {}).map((key) => {
          const id = sanitizeID(`${identifier}-${key}`);
          return (
            <CreateSection
              key={id}
              level={level + 1}
              header={key}
              contents={contents.sections[key]}
              identifier={id}
              readonly={readonly}
            />
          );
        })}
      </div>
    </div>
  );
}

export default CreateSection;
