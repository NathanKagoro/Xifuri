import request = require('supertest');
import { faker } from '@faker-js/faker';
import { app } from './init-app-test';
import {
  authHeaders,
  cancelTransactionsLock,
  createServiceItem,
  getBaseCurrency,
} from './_utils/gl';

/** TIN, VRN and TRA receipt numbers on contacts, the company and sales. */
describe('Tanzania tax identity (e2e)', () => {
  let currencyCode: string;
  let itemId: number;

  /** Sends an authenticated request and asserts that it succeeded. */
  const send = async (
    method: 'post' | 'put' | 'get',
    path: string,
    body: Record<string, any> = {},
  ) => {
    const res = await request(app.getHttpServer())
      [method](path)
      .set(authHeaders())
      .send(body);

    if (res.status >= 300) {
      throw new Error(`${method} ${path} ${res.status} ${res.text}`);
    }
    return res.body;
  };

  beforeAll(async () => {
    await cancelTransactionsLock();
    currencyCode = await getBaseCurrency();
    itemId = await createServiceItem();
  });

  it.each(['customers', 'vendors'])(
    'saves and edits the TIN and VRN of %s',
    async (type) => {
      const body = {
        displayName: `TIN ${faker.string.uuid()}`,
        customerType: 'business',
        currencyCode,
        taxNumber: '123456789',
        vatNumber: '40-012345-a',
      };
      const { id } = await send('post', `/${type}`, body);
      const created = await send('get', `/${type}/${id}`);

      expect(created.tax_number).toBe('123-456-789');
      expect(created.vat_number).toBe('40-012345-A');

      await send('put', `/${type}/${id}`, { ...body, taxNumber: '987654321' });
      const edited = await send('get', `/${type}/${id}`);

      expect(edited.tax_number).toBe('987-654-321');
    },
  );

  it('prints both tax identities and keeps the TRA receipt number', async () => {
    await send('put', '/organization', {
      name: 'Test Organization',
      location: 'TZ',
      baseCurrency: currencyCode,
      timezone: 'Africa/Dar_es_Salaam',
      fiscalYear: 'january',
      language: 'en',
      dateFormat: 'DD MMM YYYY',
      taxNumber: '111222333',
      vatNumber: '10-111222-b',
    });
    const { id: customerId } = await send('post', '/customers', {
      displayName: `PDF ${faker.string.uuid()}`,
      customerType: 'business',
      currencyCode,
      taxNumber: '444555666',
      vatNumber: '40-444555-C',
    });
    const body = {
      customerId,
      invoiceDate: '2025-03-01',
      dueDate: '2025-04-01',
      invoiceNo: faker.string.uuid(),
      delivered: true,
      entries: [{ index: 1, itemId, quantity: 1, rate: 1000 }],
    };
    const { id } = await send('post', '/sale-invoices', body);
    await send('put', `/sale-invoices/${id}`, {
      ...body,
      fiscalReceiptNo: '03TZ100200',
    });
    const invoice = await send('get', `/sale-invoices/${id}`);
    expect(invoice.fiscal_receipt_no).toBe('03TZ100200');

    const html = await request(app.getHttpServer())
      .get(`/sale-invoices/${id}`)
      .set({ ...authHeaders(), Accept: 'application/json+html' })
      .expect(200);
    const content = JSON.stringify(html.body) + html.text;

    for (const text of [
      'TIN: 111-222-333',
      'VRN: 10-111222-B',
      'TIN: 444-555-666',
      'VRN: 40-444555-C',
      '03TZ100200',
    ]) {
      expect(content).toContain(text);
    }
  });
});
