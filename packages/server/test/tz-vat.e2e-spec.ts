import request = require('supertest');
import { faker } from '@faker-js/faker';
import { app } from './init-app-test';
import {
  authHeaders,
  cancelTransactionsLock,
  createCustomer,
  createServiceItem,
  createTaxRate,
  createVendor,
  expectBalanced,
  expectLegs,
  fetchLegs,
  getBaseCurrency,
} from './_utils/gl';

/**
 * Tanzanian VAT coverage: 18% VAT, mixed with exempt lines, on every document
 * that a VAT registered business issues or receives.
 */
describe('Tanzania VAT (e2e)', () => {
  let customerId: number;
  let vendorId: number;
  let itemId: number;
  let vat18: number;

  /** Sends an authenticated request and asserts the response status. */
  const send = async (
    method: 'post' | 'put' | 'get',
    path: string,
    body: Record<string, any> = {},
    status?: number,
  ) => {
    const res = await request(app.getHttpServer())
      [method](path)
      .set(authHeaders())
      .send(body);
    const expected = status ?? (method === 'post' ? 201 : 200);

    if (res.status !== expected) {
      throw new Error(`${method} ${path} ${res.status} ${res.text}`);
    }
    return res.body;
  };

  /** Builds a document line. */
  const line = (overrides: Record<string, any> = {}) => ({
    index: 1,
    itemId,
    quantity: 1,
    rate: 100000,
    description: 'Line',
    ...overrides,
  });

  const invoiceBody = (overrides: Record<string, any> = {}) => ({
    customerId,
    invoiceDate: '2025-03-01',
    dueDate: '2025-04-01',
    invoiceNo: faker.string.uuid(),
    delivered: true,
    branchId: 1,
    warehouseId: 1,
    entries: [line({ taxRateId: vat18 })],
    ...overrides,
  });

  const receiptBody = (overrides: Record<string, any> = {}) => ({
    customerId,
    depositAccountId: 1000,
    receiptDate: '2025-03-02',
    receiptNumber: faker.string.uuid(),
    closed: true,
    branchId: 1,
    warehouseId: 1,
    entries: [line({ taxRateId: vat18 })],
    ...overrides,
  });

  const creditNoteBody = (overrides: Record<string, any> = {}) => ({
    customerId,
    creditNoteDate: '2025-03-03',
    creditNoteNumber: faker.string.uuid(),
    open: true,
    branchId: 1,
    warehouseId: 1,
    entries: [line({ taxRateId: vat18 })],
    ...overrides,
  });

  const vendorCreditBody = (overrides: Record<string, any> = {}) => ({
    vendorId,
    vendorCreditDate: '2025-03-04',
    vendorCreditNumber: faker.string.uuid(),
    open: true,
    branchId: 1,
    warehouseId: 1,
    entries: [line({ taxRateId: vat18 })],
    ...overrides,
  });

  /** Fetches the VAT report totals of the given single tax rate. */
  const vatReport = async (fromDate: string, toDate: string) => {
    const res = await request(app.getHttpServer())
      .get('/reports/sales-tax-liability-summary')
      .set({ ...authHeaders(), Accept: 'application/json' })
      .query({ fromDate, toDate, basis: 'accrual' })
      .expect(200);
    return res.body;
  };

  beforeAll(async () => {
    await cancelTransactionsLock();
    const currency = await getBaseCurrency();
    customerId = await createCustomer(currency);
    vendorId = await createVendor(currency);
    itemId = await createServiceItem();
    vat18 = await createTaxRate(18);
  });

  describe('Invoice', () => {
    it('charges VAT when 18% and exempt lines are mixed', async () => {
      const { id } = await send(
        'post',
        '/sale-invoices',
        invoiceBody({
          entries: [
            line({ taxRateId: vat18 }),
            line({ index: 2, rate: 50000 }),
          ],
        }),
      );
      const legs = await fetchLegs('SaleInvoice', id);
      expectBalanced(legs);

      const invoice = await send('get', `/sale-invoices/${id}`);
      expect(Number(invoice.total)).toBeCloseTo(168000, 2);
    });

    it('charges VAT on the price after a line discount', async () => {
      const { id } = await send(
        'post',
        '/sale-invoices',
        invoiceBody({
          entries: [
            line({
              taxRateId: vat18,
              discount: 10,
              discountType: 'percentage',
            }),
          ],
        }),
      );
      const legs = await fetchLegs('SaleInvoice', id);
      expectBalanced(legs);

      const invoice = await send('get', `/sale-invoices/${id}`);
      expect(Number(invoice.total)).toBeCloseTo(106200, 2);
    });

    it('drops the VAT when the rate is removed on edit', async () => {
      const body = invoiceBody();
      const { id } = await send('post', '/sale-invoices', body);
      await send('put', `/sale-invoices/${id}`, {
        ...body,
        entries: [line()],
      });
      const legs = await fetchLegs('SaleInvoice', id);
      expectBalanced(legs);

      const invoice = await send('get', `/sale-invoices/${id}`);
      expect(Number(invoice.total)).toBeCloseTo(100000, 2);
    });
  });

  describe('Sales receipt', () => {
    it('posts VAT added on top of the price', async () => {
      const { id } = await send('post', '/sale-receipts', receiptBody());
      const legs = await fetchLegs('SaleReceipt', id);

      expectBalanced(legs);
      expectLegs(legs, [
        { accountCode: '10001', debit: 118000 },
        { accountCode: '50002', credit: 100000 },
        { accountCode: '20006', credit: 18000 },
      ]);
    });

    it('extracts VAT from a price that includes it', async () => {
      const { id } = await send(
        'post',
        '/sale-receipts',
        receiptBody({
          isInclusiveTax: true,
          entries: [line({ rate: 118000, taxRateId: vat18 })],
        }),
      );
      const legs = await fetchLegs('SaleReceipt', id);

      expectBalanced(legs);
      expectLegs(legs, [
        { accountCode: '10001', debit: 118000 },
        { accountCode: '50002', credit: 100000 },
        { accountCode: '20006', credit: 18000 },
      ]);
    });

    it('charges VAT only on the taxed line, after its discount', async () => {
      const { id } = await send(
        'post',
        '/sale-receipts',
        receiptBody({
          entries: [
            line({
              taxRateId: vat18,
              discount: 10,
              discountType: 'percentage',
            }),
            line({ index: 2, rate: 50000 }),
          ],
        }),
      );
      const legs = await fetchLegs('SaleReceipt', id);
      expectBalanced(legs);

      const receipt = await send('get', `/sale-receipts/${id}`);
      expect(Number(receipt.total)).toBeCloseTo(156200, 2);
    });
  });

  describe('Credit note', () => {
    it('reverses the VAT and can clear the whole invoice', async () => {
      const { id: invoiceId } = await send(
        'post',
        '/sale-invoices',
        invoiceBody(),
      );
      const { id } = await send('post', '/credit-notes', creditNoteBody());
      const legs = await fetchLegs('CreditNote', id);

      expectBalanced(legs);
      expectLegs(legs, [
        { accountCode: '10007', contactId: customerId, credit: 118000 },
        { accountCode: '50002', debit: 100000 },
        { accountCode: '20006', debit: 18000 },
      ]);
      await send('post', `/credit-notes/${id}/apply-invoices`, {
        entries: [{ invoiceId, amount: 118000 }],
      });
      const invoice = await send('get', `/sale-invoices/${invoiceId}`);
      expect(Number(invoice.due_amount)).toBeCloseTo(0, 2);
    });
  });

  describe('Supplier credit', () => {
    it('reverses the input VAT', async () => {
      const { id } = await send('post', '/vendor-credits', vendorCreditBody());
      const legs = await fetchLegs('VendorCredit', id);

      expectBalanced(legs);
      expectLegs(legs, [
        { contactId: vendorId, debit: 118000 },
        { accountCode: '20006', credit: 18000 },
        { accountCode: '40002', credit: 100000 },
      ]);
    });
  });

  describe('Expense', () => {
    it('separates the VAT included in the amount paid', async () => {
      const { id } = await send('post', '/expenses', {
        paymentDate: '2025-03-05',
        paymentAccountId: 1000,
        publish: true,
        branchId: 1,
        categories: [
          {
            index: 1,
            expenseAccountId: 1021,
            amount: 118000,
            taxRateId: vat18,
          },
        ],
      });
      const legs = await fetchLegs('Expense', id);

      expectBalanced(legs);
      const vat = legs.find((leg) => leg.accountCode === '20006');
      expect(vat?.debit.amount).toBeCloseTo(18000, 2);
    });
  });

  describe('Discount on the whole document', () => {
    /** 200,000 taxed and 100,000 exempt, 10% off: VAT on 180,000. */
    const discounted = (overrides: Record<string, any> = {}) => ({
      discount: 10,
      discountType: 'percentage',
      entries: [
        line({ rate: 200000, taxRateId: vat18 }),
        line({ index: 2, rate: 100000 }),
      ],
      ...overrides,
    });
    const billBody = (overrides: Record<string, any> = {}) => ({
      vendorId,
      billDate: '2025-03-04',
      dueDate: '2025-04-04',
      billNumber: faker.string.uuid(),
      open: true,
      branchId: 1,
      warehouseId: 1,
      entries: [line({ taxRateId: vat18 })],
      ...overrides,
    });
    const vatOf = (legs: any[]) =>
      legs
        .filter((leg) => leg.accountCode === '20006')
        .reduce((sum, leg) => sum + leg.credit.amount - leg.debit.amount, 0);

    it.each([
      ['/sale-invoices', 'SaleInvoice', invoiceBody, 1],
      ['/sale-receipts', 'SaleReceipt', receiptBody, 1],
      ['/credit-notes', 'CreditNote', creditNoteBody, -1],
      ['/vendor-credits', 'VendorCredit', vendorCreditBody, 1],
      ['/bills', 'Bill', billBody, -1],
    ] as [string, string, (body: any) => any, number][])(
      'charges VAT on the price after the discount on %s',
      async (path, type, body, sign) => {
        for (const overrides of [
          discounted(),
          discounted({ discount: 30000, discountType: 'amount' }),
        ]) {
          const { id } = await send('post', path, body(overrides));
          const legs = await fetchLegs(type, id);

          expectBalanced(legs);
          expect(vatOf(legs)).toBeCloseTo(sign * 32400, 2);
          const document = await send('get', `${path}/${id}`);
          expect(Number(document.total)).toBeCloseTo(302400, 2);
        }
      },
    );

    it('extracts VAT from a discounted price that includes it', async () => {
      const { id } = await send(
        'post',
        '/sale-invoices',
        invoiceBody(
          discounted({
            isInclusiveTax: true,
            entries: [line({ rate: 236000, taxRateId: vat18 })],
          }),
        ),
      );
      const legs = await fetchLegs('SaleInvoice', id);
      expectBalanced(legs);
      expect(vatOf(legs)).toBeCloseTo(32400, 2);
    });

    it('charges the full VAT again when the discount is removed', async () => {
      const body = invoiceBody(discounted());
      const { id } = await send('post', '/sale-invoices', body);
      await send('put', `/sale-invoices/${id}`, {
        ...body,
        discount: 0,
      });
      const legs = await fetchLegs('SaleInvoice', id);
      expectBalanced(legs);
      expect(vatOf(legs)).toBeCloseTo(36000, 2);
    });

    it('prints the VAT of the taxed lines only', async () => {
      const { id } = await send(
        'post',
        '/sale-invoices',
        invoiceBody(discounted()),
      );
      const { taxes } = await send('get', `/sale-invoices/${id}`);
      expect(taxes).toHaveLength(1);
      expect(Number(taxes[0].tax_rate_amount)).toBeCloseTo(32400, 2);
    });

    it('shows the discounted price in the VAT report', async () => {
      const rate = await createTaxRate(18);
      const before = await vatReport('2025-07-01', '2025-07-31');
      await send(
        'post',
        '/sale-invoices',
        invoiceBody(
          discounted({
            invoiceDate: '2025-07-01',
            dueDate: '2025-08-01',
            entries: [
              line({ rate: 200000, taxRateId: rate }),
              line({ index: 2, rate: 100000 }),
            ],
          }),
        ),
      );
      const after = await vatReport('2025-07-01', '2025-07-31');
      const get = (report: any, name: string) =>
        Number(report.data.total?.[name]?.amount ?? 0);

      expect(
        get(after, 'taxable_amount') - get(before, 'taxable_amount'),
      ).toBeCloseTo(180000, 2);
      expect(get(after, 'tax_amount') - get(before, 'tax_amount')).toBeCloseTo(
        32400,
        2,
      );
    });

    it('applies no more than the total of a credit note', async () => {
      const { id: invoiceId } = await send(
        'post',
        '/sale-invoices',
        invoiceBody({ entries: [line({ rate: 900000 })] }),
      );
      const { id } = await send(
        'post',
        '/credit-notes',
        creditNoteBody(discounted()),
      );
      await send(
        'post',
        `/credit-notes/${id}/apply-invoices`,
        { entries: [{ invoiceId, amount: 302401 }] },
        400,
      );
      await send('post', `/credit-notes/${id}/apply-invoices`, {
        entries: [{ invoiceId, amount: 302400 }],
      });
      const creditNote = await send('get', `/credit-notes/${id}`);
      expect(Number(creditNote.credits_remaining)).toBeCloseTo(0, 2);
      expect(creditNote.is_closed).toBe(true);
    });
  });

  describe('Printed documents', () => {
    it.each([
      ['/sale-receipts', receiptBody],
      ['/credit-notes', creditNoteBody],
    ])('shows the VAT and the full total on %s', async (path, body) => {
      const { id } = await send('post', path as string, (body as any)());
      const document = await send('get', `${path}/${id}`);
      expect(document.formatted_amount).toContain('118,000');

      const res = await request(app.getHttpServer())
        .get(`${path}/${id}`)
        .set({ ...authHeaders(), Accept: 'application/json+html' })
        .expect(200);
      const content = JSON.stringify(res.body);

      expect(content).toContain('18,000');
      expect(content).toContain('118,000');
    });

    it('prints invoices that add up, also with a credit note', async () => {
      const print = async (id: number) => {
        const res = await request(app.getHttpServer())
          .get(`/sale-invoices/${id}`)
          .set({ ...authHeaders(), Accept: 'application/json+html' })
          .expect(200);
        return JSON.stringify(res.body);
      };
      const { id } = await send(
        'post',
        '/sale-invoices',
        invoiceBody({
          discount: 10,
          discountType: 'percentage',
          entries: [line({ quantity: 2, taxRateId: vat18 })],
        }),
      );
      // 200,000 less 10%, and 32,400 VAT. Only the line and subtotal say 200,000.
      const plain = await print(id);
      expect(plain.match(/200,000\.00/g)).toHaveLength(2);
      expect(plain).toContain('212,400.00');
      expect(plain).not.toContain('Payments and Credits');

      const creditNote = await send('post', '/credit-notes', creditNoteBody());
      await send('post', `/credit-notes/${creditNote.id}/apply-invoices`, {
        entries: [{ invoiceId: id, amount: 50000 }],
      });
      const credited = await print(id);
      expect(credited).toContain('Payments and Credits');
      expect(credited).toContain('162,400.00');

      const inclusive = await send(
        'post',
        '/sale-invoices',
        invoiceBody({
          isInclusiveTax: true,
          entries: [line({ rate: 118000, taxRateId: vat18 })],
        }),
      );
      expect(await print(inclusive.id)).toContain('(included)');
    });
  });

  describe('VAT report', () => {
    it('nets sales, credit notes and purchases for the month', async () => {
      const rate = await createTaxRate(18);
      const taxed = [line({ taxRateId: rate })];

      const before = await vatReport('2025-06-01', '2025-06-30');
      await send(
        'post',
        '/sale-invoices',
        invoiceBody({
          invoiceDate: '2025-06-01',
          dueDate: '2025-07-01',
          entries: taxed,
        }),
      );
      await send(
        'post',
        '/sale-receipts',
        receiptBody({ receiptDate: '2025-06-02', entries: taxed }),
      );
      await send(
        'post',
        '/credit-notes',
        creditNoteBody({
          creditNoteDate: '2025-06-03',
          entries: [line({ taxRateId: rate, rate: 50000 })],
        }),
      );
      const after = await vatReport('2025-06-01', '2025-06-30');

      const total = (r: any) => Number(r.data.total?.tax_amount?.amount ?? 0);
      // 18,000 + 18,000 - 9,000
      expect(total(after) - total(before)).toBeCloseTo(27000, 2);
    });
  });
});
