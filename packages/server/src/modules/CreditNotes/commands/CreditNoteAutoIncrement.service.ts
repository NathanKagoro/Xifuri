import { AutoIncrementOrdersService } from '@/modules/AutoIncrementOrders/AutoIncrementOrders.service';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { CreditNote } from '../models/CreditNote';

@Injectable()
export class CreditNoteAutoIncrementService {
  constructor(
    private readonly autoIncrementOrdersService: AutoIncrementOrdersService,

    @Inject(CreditNote.name)
    private readonly model: TenantModelProxy<typeof CreditNote>,
  ) {}

  /** Checks whether the given number is used already. */
  private isTaken =
    (trx?: Knex.Transaction) =>
    async (number: string): Promise<boolean> =>
      !!(await this.model().query(trx).findOne('creditNoteNumber', number));

  /**
   * Retrieve the next unique credit number.
   * @return {string}
   */
  public getNextCreditNumber(): Promise<string> {
    return this.autoIncrementOrdersService.getNextTransactionNumber(
      'credit_note',
      undefined,
      this.isTaken(),
    );
  }

  /**
   * Increment the credit note serial next number.
   */
  public incrementSerialNumber() {
    return this.autoIncrementOrdersService.incrementSettingsNextNumber(
      'credit_note',
      undefined,
      this.isTaken(),
    );
  }
}
