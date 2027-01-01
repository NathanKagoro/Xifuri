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
  fetchLegs,
  getBaseCurrency,
} from './_utils/gl';

/** The API answers in snake case. */
const toCamelCase = (value: any): any => {
  if (Array.isArray(value)) return value.map(toCamelCase);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
      toCamelCase(item),
    ]),
  );
};

/**
 * Marking documents as paid by hand: payment ID, proof file, withheld tax and
 * amounts in the billions of shillings.
 */
describe('Tanzania mark as paid (e2e)', () => {
  let customerId: number;
  let vendorId: number;
  let itemId: number;
  let vat18: number;

  const send = async (
    method: 'post' | 'put' | 'get' | 'delete',
    path: string,
    body: Record<string, any> = {},
    status?: number,
  ) => {
    const res = await request(app.getHttpServer())
      [method](path)
      .set(authHeaders())
      .send(body);

    if (res.status !== (status ?? (method === 'post' ? 201 : 200))) {
      throw new Error(`${method} ${path} ${res.status} ${res.text}`);
    }
    return toCamelCase(res.body);
  };

  const document = (overrides: Record<string, any> = {}) => ({
    branchId: 1,
    warehouseId: 1,
    entries: [
      {
        index: 1,
        itemId,
        quantity: 1,
        rate: 1000000,
        description: 'Consulting',
        taxRateId: vat18,
      },
    ],
    ...overrides,
  });

  const createInvoice = (overrides: Record<string, any> = {}) =>
    send('post', '/sale-invoices', {
      ...document(),
      customerId,
      invoiceDate: '2025-05-01',
      dueDate: '2025-06-01',
      invoiceNo: faker.string.uuid(),
      delivered: true,
      ...overrides,
    });

  const paymentBody = (
    invoiceId: number,
    amount: number,
    overrides: Record<string, any> = {},
  ) => ({
    customerId,
    paymentDate: '2025-05-10',
    depositAccountId: 1000,
    amount,
    branchId: 1,
    paymentReceiveNo: faker.string.uuid(),
    entries: [{ invoiceId, paymentAmount: amount }],
    ...overrides,
  });

  const createBill = (overrides: Record<string, any> = {}) =>
    send('post', '/bills', {
      ...document(),
      vendorId,
      billDate: '2025-05-02',
      dueDate: '2025-06-02',
      billNumber: faker.string.uuid(),
      open: true,
      ...overrides,
    });

  const billPaymentBody = (
    billId: number,
    amount: number,
    overrides: Record<string, any> = {},
  ) => ({
    vendorId,
    paymentAccountId: 1000,
    paymentDate: '2025-05-12',
    paymentNumber: faker.string.uuid(),
    amount,
    branchId: 1,
    entries: [{ billId, paymentAmount: amount }],
    ...overrides,
  });

  /** Sums the debits minus the credits by account name. */
  const sumByAccount = async (
    type: string,
    id: number,
    basis: 'cash' | 'accrual',
  ) => {
    const legs = await fetchLegs(type, id, basis);
    expectBalanced(legs);

    return legs.reduce<Record<string, number>>((sums, leg) => {
      const amount = Number(leg.debit.amount) - Number(leg.credit.amount);
      sums[leg.accountName] =
        Math.round(((sums[leg.accountName] ?? 0) + amount) * 1000) / 1000;
      return sums;
    }, {});
  };

  const upload = (content = 'slip', filename = 'M-Pesa slip.png') =>
    request(app.getHttpServer())
      .post('/attachments')
      .set(authHeaders())
      .attach('file', Buffer.from(content), {
        filename,
        contentType: 'image/png',
      });

  beforeAll(async () => {
    await cancelTransactionsLock();
    const currency = await getBaseCurrency();
    customerId = await createCustomer(currency);
    vendorId = await createVendor(currency);
    itemId = await createServiceItem();
    vat18 = await createTaxRate(18);
  });

  describe('payment ID and proof', () => {
    it('marks an invoice as paid with its method, ID and proof file', async () => {
      const invoice = await createInvoice();
      const uploaded = await upload();
      expect(uploaded.status).toBe(200);
      const { key } = uploaded.body.data;

      const created = await send(
        'post',
        '/payments-received',
        paymentBody(invoice.id, 1180000, {
          paymentMethod: 'mobile_money',
          referenceNo: 'MP250510.1200.A12345',
          attachments: [{ key }],
        }),
      );
      const payment = await send('get', `/payments-received/${created.id}`);

      expect(payment.paymentMethod).toBe('mobile_money');
      expect(payment.referenceNo).toBe('MP250510.1200.A12345');
      expect(payment.attachments.map((file) => file.key)).toEqual([key]);

      const paid = await send('get', `/sale-invoices/${invoice.id}`);
      expect(paid.isFullyPaid).toBe(true);
      expect(paid.dueAmount).toBe(0);

      const history = await send(
        'get',
        `/sale-invoices/${invoice.id}/payments`,
      );
      expect(history[0].paymentMethod).toBe('mobile_money');
      expect(history[0].attachments.map((file) => file.key)).toEqual([key]);
    });

    it('opens the proof file only through a valid link', async () => {
      const { key } = (await upload('slip content')).body.data;
      const { presignedUrl } = await send(
        'get',
        `/attachments/${encodeURIComponent(key)}/presigned-url`,
      );
      const path = new URL(presignedUrl).pathname.replace(/^\/api/, '');
      const file = await request(app.getHttpServer()).get(path);

      expect(file.status).toBe(200);
      expect(file.body.toString()).toBe('slip content');
      expect(file.headers['content-type']).toContain('image/png');
      expect(file.headers['content-disposition']).toContain(
        'M-Pesa%20slip.png',
      );
      await request(app.getHttpServer()).get(`${path}x`).expect(404);

      const forged = Buffer.from(
        JSON.stringify({
          key: '../../etc/passwd',
          name: 'x',
          type: 'text/plain',
          expires: Date.now() + 60000,
        }),
      ).toString('base64url');
      await request(app.getHttpServer())
        .get(`/attachment-files/${forged}.${path.split('.').pop()}`)
        .expect(404);
    });

    it('deletes the file with its attachment', async () => {
      const { key } = (await upload()).body.data;
      const id = encodeURIComponent(key);
      const { presignedUrl } = await send(
        'get',
        `/attachments/${id}/presigned-url`,
      );
      await send('delete', `/attachments/${id}`);

      await request(app.getHttpServer())
        .get(new URL(presignedUrl).pathname.replace(/^\/api/, ''))
        .expect(404);
    });

    it('keeps the reference and method of a supplier payment', async () => {
      const bill = await createBill();
      const created = await send(
        'post',
        '/bill-payments',
        billPaymentBody(bill.id, 1180000, {
          paymentMethod: 'bank',
          reference: 'CRDB-778812',
        }),
      );
      const payment = await send('get', `/bill-payments/${created.id}`);

      expect(payment.reference).toBe('CRDB-778812');
      expect(payment.paymentMethod).toBe('bank');
    });
  });

  describe('withheld tax', () => {
    it('settles the invoice but banks only the money received', async () => {
      const invoice = await createInvoice();
      const created = await send(
        'post',
        '/payments-received',
        paymentBody(invoice.id, 1180000, {
          withholdingTaxAmount: 50000,
          withholdingVatAmount: 60000,
          withholdingCertificateNo: 'WHT-1',
        }),
      );
      const accrual = await sumByAccount(
        'PaymentReceive',
        created.id,
        'accrual',
      );
      const cash = await sumByAccount('PaymentReceive', created.id, 'cash');

      for (const sums of [accrual, cash]) {
        expect(sums['Withholding Tax Receivable']).toBe(50000);
        expect(sums['VAT Withheld by Customers']).toBe(60000);
      }
      expect(Object.values(accrual)).toContain(1070000);
      expect(Object.values(accrual)).toContain(-1180000);

      const paid = await send('get', `/sale-invoices/${invoice.id}`);
      expect(paid.isFullyPaid).toBe(true);
    });

    it('splits a supplier payment between the bank and the TRA', async () => {
      const bill = await createBill();
      const created = await send(
        'post',
        '/bill-payments',
        billPaymentBody(bill.id, 1180000, { withholdingTaxAmount: 50000 }),
      );
      const accrual = await sumByAccount('BillPayment', created.id, 'accrual');
      await sumByAccount('BillPayment', created.id, 'cash');

      expect(accrual['Withholding Tax Payable']).toBe(-50000);
      expect(Object.values(accrual)).toContain(-1130000);
      expect(Object.values(accrual)).toContain(1180000);
      expect(accrual).not.toHaveProperty('VAT Withheld from Suppliers');
    });

    it('keeps, changes and removes the withheld tax on edit', async () => {
      const invoice = await createInvoice();
      const body = paymentBody(invoice.id, 1180000);
      const { id } = await send('post', '/payments-received', {
        ...body,
        withholdingTaxAmount: 50000,
      });
      const entry = (await send('get', `/payments-received/${id}`)).entries[0];
      const edit = (overrides: Record<string, any>) =>
        send('put', `/payments-received/${id}`, {
          ...body,
          entries: [{ ...body.entries[0], id: entry.id }],
          ...overrides,
        });
      const withheld = async () =>
        (await sumByAccount('PaymentReceive', id, 'accrual'))[
          'Withholding Tax Receivable'
        ];

      await edit({});
      expect(await withheld()).toBe(50000);
      await edit({ withholdingTaxAmount: 20000 });
      expect(await withheld()).toBe(20000);
      await edit({ withholdingTaxAmount: 0 });
      expect(await withheld()).toBeUndefined();
    });

    it('splits an expense between the bank and the TRA', async () => {
      const body = {
        paymentAccountId: 1000,
        paymentDate: '2031-04-10',
        referenceNo: 'RENT-APR',
        publish: true,
        branchId: 1,
        categories: [{ index: 1, expenseAccountId: 1021, amount: 1000000 }],
        withholdingTaxAmount: 100000,
        withholdingCertificateNo: 'WHT-RENT',
        withholdingPayeeName: 'Kariakoo Properties Ltd',
        withholdingPayeeTaxNumber: '111-222-333',
      };
      const { id } = await send('post', '/expenses', body);
      const sums = await sumByAccount('Expense', id, 'accrual');

      expect(sums['Withholding Tax Payable']).toBe(-100000);
      expect(Object.values(sums)).toContain(-900000);
      expect(Object.values(sums)).toContain(1000000);

      // A draft is not in the books, so it is not in the report.
      await send('post', '/expenses', {
        ...body,
        publish: false,
        withholdingCertificateNo: 'WHT-DRAFT',
      });
      const report = await request(app.getHttpServer())
        .get('/reports/withholding-tax')
        .set(authHeaders())
        .query({ fromDate: '2031-04-01', toDate: '2031-04-10' })
        .expect(200);
      const certificates = report.body.from_suppliers.rows.map(
        (row) => row.certificate_no,
      );
      expect(certificates).toContain('WHT-RENT');
      expect(certificates).not.toContain('WHT-DRAFT');
      expect(
        report.body.from_suppliers.rows.find(
          (row) => row.certificate_no === 'WHT-RENT',
        ),
      ).toMatchObject({
        type: 'expense',
        contact_name: 'Kariakoo Properties Ltd',
        contact_tax_number: '111-222-333',
        payment_amount: 1000000,
        tax_amount: 100000,
      });

      await send('put', `/expenses/${id}`, {
        ...body,
        withholdingTaxAmount: 0,
      });
      expect(await sumByAccount('Expense', id, 'accrual')).not.toHaveProperty(
        'Withholding Tax Payable',
      );
      await send(
        'post',
        '/expenses',
        { ...body, withholdingTaxAmount: 1000001 },
        400,
      );
    });

    it('refuses to withhold more than the payment', async () => {
      const invoice = await createInvoice();
      await send(
        'post',
        '/payments-received',
        paymentBody(invoice.id, 1000, {
          withholdingTaxAmount: 900,
          withholdingVatAmount: 200,
        }),
        400,
      );
      const bill = await createBill();
      await send(
        'post',
        '/bill-payments',
        billPaymentBody(bill.id, 1000, { withholdingTaxAmount: 1001 }),
        400,
      );
    });

    it('lists the withheld tax of a month', async () => {
      const invoice = await createInvoice();
      await send(
        'post',
        '/payments-received',
        paymentBody(invoice.id, 1180000, {
          paymentDate: '2031-02-28',
          withholdingTaxAmount: 50000,
          withholdingVatAmount: 60000,
          withholdingCertificateNo: 'WHT-FEB',
        }),
      );
      const bill = await createBill();
      await send(
        'post',
        '/bill-payments',
        billPaymentBody(bill.id, 1180000, {
          paymentDate: '2031-02-01',
          withholdingTaxAmount: 100000,
        }),
      );
      const read = async (fromDate: string, toDate: string) =>
        (
          await request(app.getHttpServer())
            .get('/reports/withholding-tax')
            .set(authHeaders())
            .query({ fromDate, toDate })
            .expect(200)
        ).body;
      const report = await read('2031-02-01', '2031-02-28');
      const customerRow = report.from_customers.rows.find(
        (row) => row.certificate_no === 'WHT-FEB',
      );
      expect(customerRow).toMatchObject({
        payment_amount: 1180000,
        tax_amount: 50000,
        vat_amount: 60000,
      });
      expect(
        report.from_suppliers.rows.some((row) => row.tax_amount === 100000),
      ).toBe(true);
      expect(
        (await read('2031-03-01', '2031-03-31')).from_customers.rows,
      ).toEqual([]);
    });
  });

  describe('large amounts', () => {
    it('invoices, discounts and banks tens of billions', async () => {
      const invoice = await createInvoice({
        discount: 500000000,
        discountType: 'amount',
        entries: [
          { index: 1, itemId, quantity: 1, rate: 50000000000, description: '' },
        ],
      });
      const saved = await send('get', `/sale-invoices/${invoice.id}`);
      expect(saved.dueAmount).toBe(49500000000);

      const created = await send(
        'post',
        '/payments-received',
        paymentBody(invoice.id, 49500000000),
      );
      const sums = await sumByAccount('PaymentReceive', created.id, 'accrual');
      expect(Object.values(sums)).toContain(49500000000);
    });

    it('transfers an item that costs more than a million', async () => {
      const item = await send('post', '/items', {
        name: faker.string.uuid(),
        type: 'inventory',
        sellable: true,
        purchasable: true,
        sellAccountId: 1026,
        costAccountId: 1019,
        inventoryAccountId: 1007,
        costPrice: 2500000,
        sellPrice: 3000000,
      });
      const warehouse = () =>
        send('post', '/warehouses', {
          name: faker.string.uuid(),
          code: faker.string.alphanumeric(5).toUpperCase(),
        });
      const transfer = await send('post', '/warehouse-transfers', {
        fromWarehouseId: (await warehouse()).id,
        toWarehouseId: (await warehouse()).id,
        date: '2025-05-01',
        transactionNumber: faker.string.uuid(),
        transferInitiated: true,
        transferDelivered: true,
        entries: [{ index: 1, itemId: item.id, quantity: 1, cost: 2500000 }],
      });
      const saved = await send('get', `/warehouse-transfers/${transfer.id}`);
      expect(Number(saved.entries[0].cost)).toBe(2500000);
    });
  });
});
