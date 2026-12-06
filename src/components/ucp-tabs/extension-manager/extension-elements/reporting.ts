import { ExtensionsState } from '../../../../function/extensions/extensions-state';
import Logger, { ConsoleLogger } from '../../../../util/scripts/logging';
import { showModalOkCancel } from '../../../modals/modal-ok-cancel';

const LOGGER = new Logger('reporting.ts');

export default async function reportAndConfirmBuildResult(
  res: ExtensionsState,
) {
  if (res.configuration.statusCode !== 0) {
    if (res.configuration.statusCode === 2) {
      const count = res.configuration.errors.length;
      const errors = res.configuration.errors.join('\n\n');
      LOGGER.msg(
        `Invalid extension configuration. New configuration has ${count} errors.\n\n${errors}`,
      ).error();
      const confirmed1 = await showModalOkCancel({
        title: 'error.capitalized',
        message: {
          key: 'extensions.configuration.invalid.confirm',
          args: { count, errors },
        },
      });
      if (!confirmed1) return false;
    }
    if (res.configuration.warnings.length > 0) {
      const msg = `Be warned, new configuration has ${
        res.configuration.warnings.length
      } warnings. Proceed anyway?\n\n${res.configuration.warnings.join(
        '\n\n',
      )}`;
      LOGGER.msg(msg).warn();
    }
  } else {
    LOGGER.msg('New configuration build without errors or warnings').info();
    ConsoleLogger.debug(res);
  }

  return true;
}
