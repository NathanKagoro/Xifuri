import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { SettingsStore } from '../Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '../Settings/Settings.types';
import { transactionIncrement } from '@/utils/transaction-increment';

/** Checks whether a transaction already uses the given number. */
export type IsNumberTaken = (number: string) => Promise<boolean>;

/**
 * Auto increment orders service.
 */
@Injectable()
export class AutoIncrementOrdersService {
  constructor(
    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: (
      trx?: Knex.Transaction,
    ) => Promise<SettingsStore>,
  ) {}

  /**
   * Check if the auto increment is enabled for the given settings group.
   * @param {string} settingsGroup - Settings group.
   * @returns {Promise<boolean>}
   */
  public autoIncrementEnabled = async (
    settingsGroup: string,
  ): Promise<boolean> => {
    const settingsStore = await this.settingsStore();
    const group = settingsGroup;

    // Settings service transaction number and prefix.
    return settingsStore.get({ group, key: 'auto_increment' }, false);
  };

  /**
   * Retrieve the next service transaction number.
   * @param {string} settingsGroup
   * @param {Function} getMaxTransactionNo
   * @return {Promise<string>}
   */
  async getNextTransactionNumber(
    group: string,
    trx?: Knex.Transaction,
    isTaken?: IsNumberTaken,
  ): Promise<string> {
    const settingsStore = await this.settingsStore(trx);

    // Settings service transaction number and prefix.
    const autoIncrement = settingsStore.get(
      { group, key: 'auto_increment' },
      false,
    );

    const settingNo = settingsStore.get({ group, key: 'next_number' }, '');
    const settingPrefix = settingsStore.get(
      { group, key: 'number_prefix' },
      '',
    );
    if (!autoIncrement) return '';

    return `${settingPrefix}${await this.skipTaken(
      settingPrefix,
      settingNo,
      isTaken,
    )}`;
  }

  /**
   * Retrieves the given number, or the first one after it that is free. A
   * number that was typed by hand would otherwise stop the automatic ones.
   * @param {string} prefix - Number prefix.
   * @param {string} number - The number to start from.
   * @param {IsNumberTaken} isTaken
   */
  private async skipTaken(
    prefix: string,
    number: string,
    isTaken?: IsNumberTaken,
  ): Promise<string> {
    let free = number;

    while (free && isTaken && (await isTaken(`${prefix}${free}`))) {
      free = transactionIncrement(free);
    }
    return free;
  }

  /**
   * Increment setting next number.
   * @param {string} orderGroup - Order group.
   * @param {string} orderNumber -Order number.
   */
  async incrementSettingsNextNumber(
    group: string,
    trx?: Knex.Transaction,
    isTaken?: IsNumberTaken,
  ) {
    const settingsStore = await this.settingsStore(trx);

    const settingNo = settingsStore.get({ group, key: 'next_number' });
    const autoIncrement = settingsStore.get({ group, key: 'auto_increment' });

    // // Can't continue if the auto-increment of the service was disabled.
    if (!autoIncrement) {
      return;
    }
    settingsStore.set(
      { group, key: 'next_number' },
      await this.skipTaken(
        settingsStore.get({ group, key: 'number_prefix' }, ''),
        transactionIncrement(settingNo),
        isTaken,
      ),
    );
    await settingsStore.save(trx);
  }
}
