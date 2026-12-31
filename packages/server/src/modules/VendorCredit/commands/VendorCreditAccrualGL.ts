import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { VendorCredit } from '../models/VendorCredit';
import { ILedgerEntry } from '@/modules/Ledger/types/Ledger.types';
import { AccountNormal } from '@/interfaces/Account';
import { Ledger } from '@/modules/Ledger/Ledger';
import { AccountingBasis } from '@/common/types/AccountingBasis';

export class VendorCreditAccrualGL {
  private APAccountId: number;
  private purchaseDiscountAccountId: number;
  private taxPayableAccountId: number;
  private otherExpensesAccountId: number;

  constructor(private vendorCredit: VendorCredit) {}

  /**
   * Sets the payable account (A/P) ID.
   * @param {number} APAccountId
   * @returns {VendorCreditAccrualGL}
   */
  public setAPAccountId(APAccountId: number) {
    this.APAccountId = APAccountId;
    return this;
  }

  /**
   * Sets the tax payable account id.
   * @param {number} taxPayableAccountId - Tax payable account id.
   */
  public setTaxPayableAccountId(taxPayableAccountId: number) {
    this.taxPayableAccountId = taxPayableAccountId;
    return this;
  }

  /**
   * Sets the purchase discount account ID.
   * @param {number} purchaseDiscountAccountId
   * @returns {VendorCreditAccrualGL}
   */
  public setPurchaseDiscountAccountId(purchaseDiscountAccountId: number) {
    this.purchaseDiscountAccountId = purchaseDiscountAccountId;
    return this;
  }

  /**
   * Sets the other expenses account ID.
   * @param {number} otherExpensesAccountId
   * @returns {VendorCreditAccrualGL}
   */
  public setOtherExpensesAccountId(otherExpensesAccountId: number) {
    this.otherExpensesAccountId = otherExpensesAccountId;
    return this;
  }

  /**
   * Retrieve the vendor credit GL common entry.
   * @param {IVendorCredit} vendorCredit
   */
  public get vendorCreditGLCommonEntry() {
    return {
      date: this.vendorCredit.vendorCreditDate,
      currencyCode: this.vendorCredit.currencyCode,
      exchangeRate: this.vendorCredit.exchangeRate,

      transactionId: this.vendorCredit.id,
      transactionType: 'VendorCredit',
      transactionNumber: this.vendorCredit.vendorCreditNumber,
      referenceNumber: this.vendorCredit.referenceNo,

      credit: 0,
      debit: 0,

      branchId: this.vendorCredit.branchId,

      basis: AccountingBasis.Accrual,
    };
  }

  /**
   * Retrieves the vendor credit payable GL entry.
   * @returns {ILedgerEntry}
   */
  public get vendorCreditPayableGLEntry(): ILedgerEntry {
    const commonEntity = this.vendorCreditGLCommonEntry;

    return {
      ...commonEntity,
      debit: this.vendorCredit.totalLocal,
      accountId: this.APAccountId,
      contactId: this.vendorCredit.vendorId,
      accountNormal: AccountNormal.CREDIT,
      index: 1,
    };
  }

  /**
   * Retrieves the vendor credit item GL entry.
   * @returns {ILedgerEntry}
   */
  public getVendorCreditGLItemEntry(
    entry: ItemEntry,
    index: number,
  ): ILedgerEntry {
    const commonEntity = this.vendorCreditGLCommonEntry;
    const totalLocal = entry.totalExcludingTax * this.vendorCredit.exchangeRate;
    const isInventoryItem = entry.item?.type === 'inventory';

    return {
      ...commonEntity,
      credit: totalLocal,
      index: index + 2,
      itemId: entry.itemId,
      // itemQuantity: entry.quantity,
      accountId: isInventoryItem
        ? entry.item.inventoryAccountId
        : (entry.costAccountId ?? entry.item?.costAccountId),
      accountNormal: AccountNormal.DEBIT,
    };
  }

  /**
   * Retrieves the tax entry of the given line.
   * @param {ItemEntry} entry - Item entry.
   * @param {number} index - Index.
   * @returns {ILedgerEntry}
   */
  private getVendorCreditTaxEntry(
    entry: ItemEntry,
    index: number,
  ): ILedgerEntry {
    return {
      ...this.vendorCreditGLCommonEntry,
      credit: entry.taxAmount * this.vendorCredit.exchangeRate,
      accountId: this.taxPayableAccountId,
      index: index + 1,
      indexGroup: 30,
      accountNormal: AccountNormal.CREDIT,
      taxRateId: entry.taxRateId,
      taxRate: entry.taxRate,
    };
  }

  /**
   * Retrieves the tax entries of the taxed lines.
   * @returns {ILedgerEntry[]}
   */
  private get taxEntries(): ILedgerEntry[] {
    return this.vendorCredit.entries
      .filter((entry) => entry.taxAmount > 0)
      .map((entry, index) => this.getVendorCreditTaxEntry(entry, index));
  }

  /**
   * Retrieves the vendor credit discount GL entry.
   * @returns {ILedgerEntry}
   */
  public get discountEntry(): ILedgerEntry {
    const commonEntry = this.vendorCreditGLCommonEntry;

    return {
      ...commonEntry,
      debit: this.vendorCredit.discountAmountLocal,
      accountId: this.purchaseDiscountAccountId,
      accountNormal: AccountNormal.DEBIT,
      index: 1,
      indexGroup: 40,
    };
  }

  /**
   * Retrieves the vendor credit adjustment GL entry.
   * @returns {ILedgerEntry}
   */
  public get adjustmentEntry(): ILedgerEntry {
    const commonEntry = this.vendorCreditGLCommonEntry;
    const adjustmentAmount = Math.abs(this.vendorCredit.adjustmentLocal);

    return {
      ...commonEntry,
      credit: this.vendorCredit.adjustmentLocal > 0 ? adjustmentAmount : 0,
      debit: this.vendorCredit.adjustmentLocal < 0 ? adjustmentAmount : 0,
      accountId: this.otherExpensesAccountId,
      accountNormal: AccountNormal.DEBIT,
      index: 1,
      indexGroup: 40,
    };
  }

  /**
   * Retrieve the vendor credit GL entries.
   * @return {ILedgerEntry[]}
   */
  public getVendorCreditGLEntries(): ILedgerEntry[] {
    const payableEntry = this.vendorCreditPayableGLEntry;
    const itemsEntries = this.vendorCredit.entries.map((entry, index) =>
      this.getVendorCreditGLItemEntry(entry, index),
    );
    const discountEntry = this.discountEntry;
    const adjustmentEntry = this.adjustmentEntry;

    return [
      payableEntry,
      discountEntry,
      adjustmentEntry,
      ...itemsEntries,
      ...this.taxEntries,
    ];
  }

  /**
   * Retrieves the vendor credit ledger.
   * @returns {Ledger}
   */
  public getVendorCreditLedger(): Ledger {
    const entries = this.getVendorCreditGLEntries();
    return new Ledger(entries);
  }
}
