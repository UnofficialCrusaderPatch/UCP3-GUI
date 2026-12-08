/* eslint-disable react/require-default-props */
import './extension-element.css';
import '../../buttons/customize-extension-button.css';
import '../../../../common/minimal.css';

import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { ReactNode } from 'react';
import { Download, ExclamationCircleFill } from 'react-bootstrap-icons';
import {
  AvailableExtensionVersionsDictionary,
  AVAILABLE_EXTENSION_VERSIONS_ATOM,
  PREFERRED_EXTENSION_VERSION_ATOM,
} from '../../../../../function/extensions/state/state';
import { Extension } from '../../../../../config/ucp/common';
import { setOverlayContent } from '../../../../overlay/overlay';
import {
  ExtensionViewer,
  ExtensionViewerProps,
} from '../../extension-viewer/extension-viewer';
import { customizeExtensionButtonCallback } from '../customize-extension-button-callback';
import { OverrideViewer, OverrideViewerProps } from '../override-viewer';
import { MessageType } from '../../../../../localization/localization';
import { MoveArrows } from './move-arrows';
import { ArrowButton } from './arrow-button';
import { CustomizeButton } from './customize-button';
import { InstalledExtensionFolderButton } from './shell-open-button';
import {
  BUSY_CONTENT_COUNT,
  CONTENT_UPDATES_ATOM,
} from '../../../content-manager/state/atoms';
import { updateContentCallback } from '../../../content-manager/buttons/callbacks/install-button-callback';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../../footer/footer';
import { useMessage } from '../../../../general/message';

// eslint-disable-next-line import/prefer-default-export
export function ExtensionElement(props: {
  ext: Extension;
  fixedVersion: boolean;
  active: boolean;
  movability: { up: boolean; down: boolean };
  buttonText: MessageType;
  clickCallback: () => void;
  moveCallback: (event: { name: string; type: 'up' | 'down' }) => void;
  revDeps: string[];
  displayCustomizeButton: boolean;
  displayShellOpenButton: boolean;
  showExclamationMark: boolean;
  familyToggle?: ReactNode;
  displayName?: string;
  actionDisabled?: boolean;
  /** The extension whose version and update the row shows, instead of `ext`. */
  versionOf?: Extension;
}) {
  const {
    ext,
    fixedVersion,
    active,
    movability,
    moveCallback,
    revDeps,
    clickCallback,
    buttonText,
    displayCustomizeButton,
    displayShellOpenButton,
    showExclamationMark,
    familyToggle,
    displayName: displayNameOverride,
    actionDisabled,
    versionOf,
  } = props;
  const { name, version, author } = ext.definition;
  const shown = versionOf ?? ext;
  const displayName = displayNameOverride ?? ext.definition['display-name'];

  const arrows = active ? (
    <MoveArrows
      extensionName={ext.name}
      movability={movability}
      moveCallback={moveCallback}
    />
  ) : (
    // eslint-disable-next-line react/jsx-no-useless-fragment
    <></>
  );

  const enableButton =
    !active && !actionDisabled ? (
      <ArrowButton
        className="enable-arrow"
        clickCallback={clickCallback}
        buttonText={buttonText}
        disabled={actionDisabled || revDeps.length > 0}
      />
    ) : (
      // eslint-disable-next-line react/jsx-no-useless-fragment
      <></>
    );

  const disableButton = active ? (
    <ArrowButton
      className="disable-arrow"
      clickCallback={clickCallback}
      buttonText={
        revDeps.length > 0
          ? {
              key: 'extensions.is.dependency',
              args: { dependencies: revDeps.map((e) => `${e}`).join(', ') },
            }
          : buttonText
      }
      disabled={revDeps.length > 0}
    />
  ) : (
    // eslint-disable-next-line react/jsx-no-useless-fragment
    <></>
  );

  const versions: AvailableExtensionVersionsDictionary = useAtomValue(
    AVAILABLE_EXTENSION_VERSIONS_ATOM,
  );

  const availableVersions = fixedVersion
    ? versions[shown.name].filter((v) => v === shown.version)
    : versions[name];

  const [preferredVersions, setPreferredVersions] = useAtom(
    PREFERRED_EXTENSION_VERSION_ATOM,
  );

  const preferredVersion = fixedVersion
    ? shown.version
    : (preferredVersions[name] ?? availableVersions[0]);

  const update = useAtomValue(CONTENT_UPDATES_ATOM).get(shown.name);
  const busy = useAtomValue(BUSY_CONTENT_COUNT) > 0;
  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);
  const localize = useMessage();
  const showUpdateHelp = () =>
    setStatusBarMessage('extensions.update.statusbar');
  const hideUpdateHelp = () => setStatusBarMessage(undefined);
  const updateButton = update ? (
    <button
      type="button"
      className="customize-extension-button extension-update-button"
      disabled={busy}
      aria-label={localize({
        key: 'extensions.update.available',
        args: { version: update.definition.version },
      })}
      title={localize('extensions.update.statusbar')}
      onClick={() => updateContentCallback([update])}
      onMouseEnter={showUpdateHelp}
      onMouseLeave={hideUpdateHelp}
      onFocus={showUpdateHelp}
      onBlur={hideUpdateHelp}
    >
      <Download aria-hidden />
      {update.definition.version}
    </button>
  ) : null;

  const versionDropdown = (
    <div>
      <select
        className="extension-version-dropdown"
        disabled={fixedVersion}
        value={preferredVersion}
        onChange={(event) => {
          const newValue = event.target.value;
          preferredVersions[name] = newValue;
          setPreferredVersions({ ...preferredVersions });
        }}
      >
        {availableVersions.map((v) => (
          <option key={`${shown.name}-${v}`} value={v}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div key={`${name}-${version}-${author}`} className="extension-element">
      {disableButton}
      <div
        className={`extension-name-box ${familyToggle ? 'extension-name-box--family' : ''}`}
      >
        {familyToggle}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span
          className="extension-name-box__name"
          onClick={() => {
            setOverlayContent<ExtensionViewerProps>(
              ExtensionViewer,
              true,
              true,
              { extension: ext },
            );
          }}
        >
          {displayName}
        </span>
      </div>
      {showExclamationMark ? (
        <button
          type="button"
          className="minimal-button"
          onClick={() => {
            setOverlayContent<OverrideViewerProps>(OverrideViewer, true, true, {
              extension: ext,
            });
          }}
        >
          <ExclamationCircleFill style={{ color: 'gray' }} />
        </button>
      ) : null}
      {displayShellOpenButton ? (
        <InstalledExtensionFolderButton extension={ext} active={active} />
      ) : null}
      {displayCustomizeButton ? (
        <CustomizeButton
          clickCallback={() => customizeExtensionButtonCallback(ext)}
        />
      ) : (
        // eslint-disable-next-line react/jsx-no-useless-fragment
        <></>
      )}
      {updateButton}
      {versionDropdown}
      {arrows}
      {enableButton}
    </div>
  );
}
