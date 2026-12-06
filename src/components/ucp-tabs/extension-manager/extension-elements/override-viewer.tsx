import { useAtomValue } from 'jotai';
import Markdown, { Components } from 'react-markdown';
import { Extension } from '../../../../config/ucp/common';
import { OverlayContentProps } from '../../../overlay/overlay';
import { EXTENSION_STATE_INTERFACE_ATOM } from '../../../../function/extensions/state/state';
import { compareObjects } from '../../../../util/scripts/objectCompare';
import Message, { useMessage } from '../../../general/message';

/* eslint-disable react/jsx-props-no-spreading */
const theme = {
  strong(props) {
    const { node, ...rest } = props;
    return <span style={{ color: 'green' }} {...rest} />;
  },
  em(props) {
    const { node, ...rest } = props;
    return <span style={{ color: 'red' }} {...rest} />;
  },
} as Partial<Components>;

const QUALIFIER_LABELS: Record<string, string> = {
  required: 'config.qualifier.required',
  suggested: 'config.qualifier.suggested',
  unspecified: 'extensions.conflict.qualifier.unspecified',
};

export type OverrideViewerProps = {
  extension: Extension;
};

export function OverrideViewer(
  props: OverlayContentProps<OverrideViewerProps>,
) {
  const { args, closeFunc } = props;
  const { extension } = args;

  const extensionsState = useAtomValue(EXTENSION_STATE_INTERFACE_ATOM);
  const localize = useMessage();
  const valueLine = (side: { qualifier: string; value: unknown }) =>
    localize({
      key: 'extensions.conflict.value',
      args: {
        qualifier:
          side.qualifier in QUALIFIER_LABELS
            ? localize(QUALIFIER_LABELS[side.qualifier])
            : side.qualifier,
        value:
          side.value instanceof Object
            ? localize('extensions.conflict.value.object')
            : `(${side.value})`,
      },
    });
  const statusLine = (status: string) =>
    localize({ key: 'extensions.conflict.status', args: { status } });
  const overrides = extensionsState.configuration.overrides
    .get(extension.name)!
    .filter(
      (override) =>
        !override.overridden.url.endsWith('.menu') &&
        !override.overridden.url.endsWith('.defaultLanguage'),
    )
    .filter(
      (override) =>
        !compareObjects(override.overridden.value, override.overriding.value),
    );

  const content = overrides
    .map(
      (override) =>
        `
${override.overridden.url}:
1. ${override.overriding.name}  
   ${valueLine(override.overriding)}  
   ${statusLine(`**${localize('extensions.conflict.status.applied')}**`)}
2. ${override.overridden.name}  
   ${valueLine(override.overridden)}  
   ${statusLine(`*${localize('extensions.conflict.status.overridden')}*`)}`,
      // <p key={override.overridden.url}>
      //    {override.overridden.url} as {override.overridden.qualifier}{' '}
      //   by {override.overridden.name}{' '}
      //   {override.overridden.value instanceof Object
      //     ? ''
      //     : `(${override.overridden.value})`}{' '}
      //   is being overridden with a different value by {override.overriding.name}{' '}
      //   {override.overriding.value instanceof Object
      //     ? ''
      //     : `(${override.overriding.value})`}
      // </p>
    )
    .join('\n');

  return (
    <div className="credits-container">
      <h1 className="credits-title">
        <Message message="extensions.conflict.title" />
      </h1>
      <div
        className="parchment-box-dark credits-text-box"
        style={{
          backgroundImage: '',
        }}
      >
        <div
          className="credits-text text-light"
          style={{ fontFamily: 'monospace' }}
        >
          <Markdown components={theme}>{content}</Markdown>
        </div>
      </div>
      <button type="button" className="credits-close" onClick={closeFunc}>
        <Message message="close" />
      </button>
    </div>
  );
}
