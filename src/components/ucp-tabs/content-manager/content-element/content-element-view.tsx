/* eslint-disable react/require-default-props */
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  CheckCircle,
  CheckCircleFill,
  CircleFill,
  ExclamationCircleFill,
  Globe,
  Link45deg,
} from 'react-bootstrap-icons';
import { ReactNode, useMemo } from 'react';
import {
  CONTENT_INTERFACE_STATE_ATOM,
  contentInstallationStatusAtoms,
  filteredContentElementsAtom,
  isContentInUseAtom,
  STORE_UNINSTALL_ERRORS_ATOM,
  LAST_CLICKED_CONTENT_ATOM,
} from '../state/atoms';
import { CURRENT_DISPLAYED_TAB } from '../../tabs-state';
import { ContentElement } from '../../../../function/content/types/content-element';
import { STATUS_BAR_MESSAGE_ATOM } from '../../../footer/footer';
import { getStore } from '../../../../hooks/jotai/base';
import { createExtensionID } from '../../../../function/global/constants/extension-id';
import Message, { useMessage } from '../../../general/message';
import { SimpleMessageType } from '../../../../localization/localization';
import { ContentInstallationStatus } from '../state/downloads/download-progress';

const shiftSelectionStartAtom = atom<string>('');
const NO_REMOVAL_ERRORS: string[] = [];
const NO_REMOVAL_ERRORS_ATOM = atom({ state: 'loading' } as const);

export type ContentElementViewProps = {
  data: ContentElement;
  familyToggle?: ReactNode;
  displayName?: string;
  /** Ids whose install progress the row shows; its own by default. */
  progressIds?: string[];
};
// eslint-disable-next-line import/prefer-default-export
export function ContentElementView(props: ContentElementViewProps) {
  const {
    data,
    familyToggle,
    displayName: displayNameOverride,
    progressIds,
  } = props;
  const { definition, installed, online } = data;
  const { name, version } = definition;
  const displayName = displayNameOverride ?? definition['display-name'];

  const id = `${name}@${version}`;

  const [contentInterfaceState, setContentInterfaceState] = useAtom(
    CONTENT_INTERFACE_STATE_ATOM,
  );

  const isSelected =
    contentInterfaceState.selected.find((e) => e === data) === data;

  const selectedStyle = isSelected
    ? { background: 'rgba(255, 255, 0, 0.42)' }
    : {};

  const progressKey = (progressIds ?? [id]).join(' ');
  const installationStatusAtom = useMemo(
    () =>
      atom(
        (get): ContentInstallationStatus =>
          progressKey
            .split(' ')
            .filter(Boolean)
            .map((progressId) =>
              get(contentInstallationStatusAtoms(progressId)),
            )
            .find((status) => status.action !== 'idle') ?? {
            action: 'idle',
            name: id,
          },
      ),
    [id, progressKey],
  );

  const isOnline = online;
  const isInstalled = installed;

  const progressElementAtom = useMemo(
    () =>
      atom((get) => {
        const installationStatus = get(installationStatusAtom);
        const progressElement =
          installationStatus.action === 'download' ||
          installationStatus.action === 'install' ||
          installationStatus.action === 'uninstall' ? (
            <span className="ms-2">
              (<span className="ps-2">{`${installationStatus.progress}`}</span>
              %)
            </span>
          ) : (
            <span />
          );

        return progressElement;
      }),
    [installationStatusAtom],
  );

  const progressElement = useAtomValue(progressElementAtom);

  const setStatusBarMessage = useSetAtom(STATUS_BAR_MESSAGE_ATOM);

  const isInUseAtom = useMemo(
    () =>
      atom(
        (get) =>
          get(isContentInUseAtom).filter((iuce) => iuce === data).length > 0,
      ),
    [data],
  );
  const isInUse = useAtomValue(isInUseAtom);
  // Rows exist while the Store tab is hidden; they read eligibility once it is shown.
  const storeShown = useAtomValue(CURRENT_DISPLAYED_TAB) === 'content-manager';
  const allRemovalErrors = useAtomValue(
    storeShown ? STORE_UNINSTALL_ERRORS_ATOM : NO_REMOVAL_ERRORS_ATOM,
  );
  const removalErrors =
    (allRemovalErrors.state === 'hasData' && allRemovalErrors.data.get(id)) ||
    NO_REMOVAL_ERRORS;
  const localize = useMessage();
  let removalMessage: SimpleMessageType | undefined = isInUse
    ? { key: 'store.element.activated.uninstall', args: { name } }
    : undefined;
  if (removalErrors.length)
    removalMessage = 'store.element.uninstall.dependents';
  const removalHelp = removalMessage ? localize(removalMessage) : undefined;

  const statusElementAtom = useMemo(
    () =>
      atom((get) => {
        const installationStatus = get(installationStatusAtom);
        let statusElement;
        if (installationStatus.action === 'complete') {
          statusElement = (
            <CircleFill
              style={{
                color: 'orange',
              }}
              onMouseEnter={() => {
                setStatusBarMessage('store.content.status.change');
              }}
              onMouseLeave={() => {
                setStatusBarMessage(undefined);
              }}
            />
          );
        } else if (
          installationStatus.action === 'download' ||
          installationStatus.action === 'install' ||
          installationStatus.action === 'uninstall'
        ) {
          statusElement = (
            <div
              className="spinner-border"
              role="status"
              style={{
                width: '1rem',
                height: '1rem',
                verticalAlign: 'middle',
              }}
            >
              <span className="visually-hidden">
                <Message message="store.element.status.processing" />
              </span>
            </div>
          );
        } else if (installationStatus.action === 'error') {
          statusElement = (
            <ExclamationCircleFill
              onMouseEnter={() => {
                setStatusBarMessage(installationStatus.message);
              }}
              onMouseLeave={() => {
                setStatusBarMessage(undefined);
              }}
            />
          );
        } else if (
          installationStatus.action === 'idle' &&
          isOnline &&
          !isInstalled
        ) {
          statusElement = (
            <Globe
              style={{
                color: 'blue',
              }}
              onMouseEnter={() => {
                setStatusBarMessage(`store.element.install.available`);
              }}
              onMouseLeave={() => {
                setStatusBarMessage(undefined);
              }}
            />
          );
        } else if (
          installationStatus.action === 'idle' &&
          isOnline &&
          isInstalled
        ) {
          statusElement = (
            <CheckCircleFill
              style={{
                color: 'darkgreen',
                opacity: isInUse ? '50%' : '100%',
              }}
              onMouseEnter={() => {
                setStatusBarMessage(`store.element.installed.online`);
              }}
              onMouseLeave={() => {
                setStatusBarMessage(undefined);
              }}
            />
          );
        } else if (
          installationStatus.action === 'idle' &&
          !isOnline &&
          isInstalled
        ) {
          statusElement = (
            <CheckCircle
              style={{
                color: 'darkgreen',
              }}
              onMouseEnter={() => {
                setStatusBarMessage(`store.element.installed.locally`);
              }}
              onMouseLeave={() => {
                setStatusBarMessage(undefined);
              }}
            />
          );
        } else {
          statusElement = (
            <CheckCircle
              style={{
                color: 'red',
              }}
            />
          );
        }
        return statusElement;
      }),
    [
      installationStatusAtom,
      isInstalled,
      isOnline,
      isInUse,
      setStatusBarMessage,
    ],
  );

  const statusElement = useAtomValue(statusElementAtom);

  const progressBarColorAtom = useMemo(
    () =>
      atom((get) => {
        const installationStatus = get(installationStatusAtom);
        let progressBarColor;
        if (installationStatus.action === 'download') {
          progressBarColor = 'rgba(0, 200, 0, 0.62)';
        } else if (installationStatus.action === 'install') {
          progressBarColor = 'rgba(0, 0, 200, 0.62)';
        } else if (installationStatus.action === 'uninstall') {
          progressBarColor = 'rgba(200, 0, 0, 0.62)';
        } else if (installationStatus.action === 'error') {
          progressBarColor = 'rgba(200, 0, 0, 1.00)';
        } else {
          progressBarColor = 'rgba(0, 0, 0, 0.62)';
        }
        return progressBarColor;
      }),
    [installationStatusAtom],
  );
  const progressBarColor = useAtomValue(progressBarColorAtom);

  const progressValueAtom = useMemo(
    () =>
      atom((get) => {
        const installationStatus = get(installationStatusAtom);
        let progressValue;
        if (
          installationStatus.action === 'install' ||
          installationStatus.action === 'download' ||
          installationStatus.action === 'uninstall'
        ) {
          progressValue = installationStatus.progress;
        } else if (installationStatus.action === 'complete') {
          progressValue = 0;
        } else {
          progressValue = 100;
        }
        return progressValue;
      }),
    [installationStatusAtom],
  );
  const progressValue = useAtomValue(progressValueAtom);

  const progressOverlayElementAtom = useMemo(
    () =>
      atom((get) => {
        const installationStatus = get(installationStatusAtom);
        return installationStatus.action !== 'idle' ? (
          <div
            style={{
              // eslint-disable-next-line no-nested-ternary
              width: `${progressValue}%`,
              height: '20%',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'flex',
              backgroundColor: progressBarColor,
            }}
          />
        ) : undefined;
      }),
    [installationStatusAtom, progressBarColor, progressValue],
  );

  const progressOverlayElement = useAtomValue(progressOverlayElementAtom);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      key={`${name}-${version}`}
      className="extension-element"
      title={removalHelp}
      style={{ cursor: 'pointer', position: 'relative', ...selectedStyle }}
      onMouseEnter={() => {
        if (removalMessage) setStatusBarMessage(removalMessage);
      }}
      onMouseLeave={() => {
        setStatusBarMessage(undefined);
      }}
      onClick={(e) => {
        getStore().set(LAST_CLICKED_CONTENT_ATOM, data);

        let newSelection = [...contentInterfaceState.selected];

        const sssa = getStore().get(shiftSelectionStartAtom);
        if (sssa === '') {
          getStore().set(shiftSelectionStartAtom, id);
          newSelection = [data];
        }

        if (e.shiftKey) {
          if (sssa !== '') {
            const f = getStore().get(filteredContentElementsAtom);
            const ids = f.map((ce) => createExtensionID(ce));

            const lastIndex = ids.indexOf(id);
            const firstIndex = ids.indexOf(
              getStore().get(shiftSelectionStartAtom),
            );
            newSelection = f.filter((value, index) =>
              firstIndex < lastIndex
                ? index >= firstIndex && index <= lastIndex
                : index >= lastIndex && index <= firstIndex,
            );
            // getStore().set(shiftSelectionStartAtom, '');
          }
        } else {
          getStore().set(shiftSelectionStartAtom, id);
          if (!isSelected) {
            if (e.ctrlKey) {
              newSelection.push(data);
            } else {
              newSelection = [data];
            }
          } else if (e.ctrlKey) {
            const index = newSelection.findIndex((value) => value === data);
            if (index !== -1) {
              newSelection.splice(index, 1);
            }
          } else if (contentInterfaceState.selected.length > 1) {
            newSelection = [data];
          } else {
            newSelection = [];
          }
        }
        setContentInterfaceState({
          ...contentInterfaceState,
          selected: newSelection,
        });
      }}
    >
      {progressOverlayElement}
      <div
        className={`extension-name-box ${familyToggle ? 'extension-name-box--family' : ''}`}
      >
        {familyToggle}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span
          className={`extension-name-box__name ${isInUse ? ' text-muted' : ''}`}
        >
          {displayName || name}
        </span>
      </div>
      <div>{version}</div>
      <div className="me-2">{progressElement}</div>
      <div className="me-auto" style={{ paddingRight: '3px' }}>
        {statusElement}
        {removalErrors.length > 0 && (
          <Link45deg className="ms-1" title={removalHelp} />
        )}
      </div>
    </div>
  );
}
