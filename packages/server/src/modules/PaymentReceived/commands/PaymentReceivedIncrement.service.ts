import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { AutoIncrementOrdersService } from '@/modules/AutoIncrementOrders/AutoIncrementOrders.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { PaymentReceived } from '../models/PaymentReceived';

@Injectable()
export class PaymentReceivedIncrement {
  /**
   * @param {AutoIncrementOrdersService} autoIncrementOrdersService - Auto increment orders service.
   */
  constructor(
    private readonly autoIncrementOrdersService: AutoIncrementOrdersService,

    @Inject(PaymentReceived.name)
    private readonly model: TenantModelProxy<typeof PaymentReceived>,
  ) {}

  /** Checks whether the given number is used already. */
  private isTaken =
    (trx?: Knex.Transaction) =>
    async (number: string): Promise<boolean> =>
      !!(await this.model().query(trx).findOne('paymentReceiveNo', number));

  /**
   * Retrieve the next unique payment receive number.
   * @return {Promise<string>}
   */
  public getNextPaymentReceiveNumber(trx?: Knex.Transaction): Promise<string> {
    return this.autoIncrementOrdersService.getNextTransactionNumber(
      'payment_receives',
      trx,
      this.isTaken(trx),
    );
  }

  /**
   * Increment the payment receive next number.
   */
  public incrementNextPaymentReceiveNumber(trx?: Knex.Transaction) {
    return this.autoIncrementOrdersService.incrementSettingsNextNumber(
      'payment_receives',
      trx,
      this.isTaken(trx),
    );
  }
}
