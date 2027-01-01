import request = require('supertest');
import { createSign, generateKeyPairSync } from 'crypto';
import { faker } from '@faker-js/faker';
import { app, orgainzationId } from './init-app-test';
import { clickPesaChecksum } from '../src/modules/TanzaniaPayments/gateways/ClickPesaGateway';
import { selcomDigest } from '../src/modules/TanzaniaPayments/gateways/SelcomGateway';
import {
  authHeaders,
  cancelTransactionsLock,
  createCustomer,
  createServiceItem,
  expectBalanced,
  expectLegs,
  fetchLegs,
} from './_utils/gl';

const KEYS = {
  AzamPay: {
    appName: 'app',
    clientId: 'client',
    clientSecret: 'azam-secret',
    apiKey: 'azam-key',
  },
  ClickPesa: {
    clientId: 'client',
    apiKey: 'click-secret',
    checksumKey: 'check-key',
  },
  Selcom: { vendor: 'TILL1', apiKey: 'selcom-key', apiSecret: 'selcom-secret' },
  Pesapal: { consumerKey: 'pesapal-key', consumerSecret: 'pesapal-secret' },
};

type GatewayOrder = { amount: number; status: string; currency?: string };

/**
 * Online payments of invoices, tested with fake gateways that answer in the
 * documented format of each provider.
 */
describe('Tanzania payments (e2e)', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const realFetch = global.fetch;
  const orders = new Map<string, GatewayOrder>();
  const sent: Array<{ url: string; headers: any; body: any }> = [];
  const callbackPaths: Record<string, string> = {};
  let mode: 'normal' | 'reject' | 'timeout' = 'normal';
  let customerId: number;
  let itemId: number;

  /** Answers the requests to the gateways. */
  const fakeFetch = async (input: any, init: any = {}) => {
    const url = String(input);
    const body = init.body ? JSON.parse(init.body) : {};
    const reply = (data: any, status = 200) =>
      new Response(JSON.stringify(data), { status });

    sent.push({ url, headers: init.headers, body });

    // Sign in.
    if (url.endsWith('/GenerateToken'))
      return reply({ success: true, data: { accessToken: 'azam-token' } });
    if (url.endsWith('/generate-token'))
      return reply({ success: true, token: 'Bearer click-token' });
    if (url.endsWith('/RequestToken')) return reply({ token: 'pesa-token' });
    if (url.includes('/public-key')) return reply({ success: true, publicKey });
    if (url.endsWith('/RegisterIPN')) return reply({ ipn_id: 'ipn-1' });

    // Start.
    const reference =
      body.externalId ?? body.orderReference ?? body.order_id ?? body.id;
    if (init.method === 'POST' && reference) {
      if (mode === 'timeout') throw new Error('timeout');
      if (mode === 'reject')
        return reply({ message: 'Insufficient balance', success: false }, 400);
      if (!url.endsWith('/wallet-payment'))
        orders.set(reference, {
          amount: Number(body.amount),
          status: 'PENDING',
        });
      if (url.includes('selcom'))
        return reply({
          resultcode: url.endsWith('/wallet-payment') ? '111' : '000',
        });
      if (url.includes('pesapal'))
        return reply({
          order_tracking_id: `track-${reference}`,
          redirect_url: 'https://cybqa.pesapal.com/pay',
        });
      return reply({
        success: true,
        transactionId: `tx-${reference}`,
        id: `tx-${reference}`,
        status: 'PROCESSING',
      });
    }
    // Status.
    const id = url.match(/TZ[0-9A-F]{18}/)?.[0];
    const order = orders.get(id);
    const paid = order?.status === 'PAID';
    const failed = order?.status === 'FAILED';

    if (!order) return reply({ message: 'Not found' }, 404);
    if (url.includes('clickpesa'))
      return reply([
        {
          orderReference: id,
          status: paid ? 'SUCCESS' : failed ? 'FAILED' : 'PROCESSING',
          collectedAmount: order.amount,
          collectedCurrency: order.currency ?? 'TZS',
          paymentReference: `cp-${id}`,
          message: failed ? 'Cancelled by customer' : 'ok',
        },
      ]);
    if (url.includes('selcom'))
      return reply({
        data: [
          {
            order_id: id,
            amount: String(order.amount),
            payment_status: paid
              ? 'COMPLETED'
              : failed
                ? 'REJECTED'
                : 'PENDING',
            reference: `se-${id}`,
          },
        ],
      });
    return reply({
      merchant_reference: id,
      status_code: paid ? 1 : failed ? 2 : 0,
      amount: order.amount,
      currency: order.currency ?? 'TZS',
      confirmation_code: `pp-${id}`,
    });
  };

  /** Sends an authenticated request. */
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
    const isExpected = status ? res.status === status : res.status < 300;

    if (!isExpected) {
      throw new Error(`${method} ${path} ${res.status} ${res.text}`);
    }
    return res.body;
  };

  const createInvoice = async (rate = 50000, currencyOwner = customerId) => {
    const { id } = await send('post', '/sale-invoices', {
      customerId: currencyOwner,
      invoiceDate: '2025-03-01',
      dueDate: '2025-04-01',
      invoiceNo: faker.string.uuid(),
      delivered: true,
      branchId: 1,
      warehouseId: 1,
      entries: [{ index: 1, itemId, quantity: 1, rate }],
    });
    return id as number;
  };

  const pay = (invoiceId: number, body: any = {}, status?: number) =>
    send(
      'post',
      `/tanzania-payments/invoices/${invoiceId}/payments`,
      { gateway: 'ClickPesa', phone: '0754123456', ...body },
      status,
    );

  const check = (reference: string) =>
    send('post', `/tanzania-payments/payments/${reference}/check`);

  const dueAmount = async (invoiceId: number) =>
    Number((await send('get', `/sale-invoices/${invoiceId}`)).due_amount);

  /** Builds a callback in the format of each gateway. */
  const callbackOf = (
    gateway: string,
    reference: string,
    overrides: any = {},
  ) => {
    if (gateway === 'ClickPesa')
      return { event: 'PAYMENT RECEIVED', data: { orderReference: reference } };
    if (gateway === 'Selcom')
      return { order_id: reference, payment_status: 'COMPLETED' };
    if (gateway === 'Pesapal')
      return { OrderMerchantReference: reference, OrderTrackingId: 'x' };

    const body = {
      utilityref: reference,
      externalreference: `az-${reference}`,
      transactionstatus: 'success',
      operator: 'Mpesa',
      amount: String(orders.get(reference)?.amount),
      ...overrides,
    };
    return {
      signature: createSign('SHA256')
        .update(
          `${body.utilityref}${body.externalreference}${body.transactionstatus}${body.operator}`,
        )
        .sign(privateKey, 'base64'),
      ...body,
      ...overrides,
    };
  };

  const callback = (
    gateway: string,
    body: any,
    path = callbackPaths[gateway],
  ) => request(app.getHttpServer()).post(path).send(body);

  beforeAll(async () => {
    global.fetch = fakeFetch as any;
    await cancelTransactionsLock();
    customerId = await createCustomer('TZS');
    itemId = await createServiceItem();

    for (const [gateway, credentials] of Object.entries(KEYS)) {
      await send('put', `/tanzania-payments/gateways/${gateway}`, {
        enabled: true,
        sandbox: true,
        credentials,
      });
    }
    for (const gateway of await send('get', '/tanzania-payments/gateways')) {
      callbackPaths[gateway.gateway] = gateway.callback_url.replace(
        /^.*\/api/,
        '',
      );
    }
  });

  beforeEach(() => {
    mode = 'normal';
  });

  afterAll(() => {
    global.fetch = realFetch;
  });

  describe('Settings', () => {
    it('never returns the keys', async () => {
      const text = JSON.stringify(
        await send('get', '/tanzania-payments/gateways'),
      );
      for (const secret of [
        'azam-secret',
        'azam-key',
        'click-secret',
        'selcom-secret',
        'pesapal-secret',
      ]) {
        expect(text).not.toContain(secret);
      }
      expect(text).toContain('clientSecret');
    });

    it('keeps the saved keys when they are left empty', async () => {
      await send('put', '/tanzania-payments/gateways/Selcom', {
        enabled: true,
        sandbox: true,
        credentials: { apiSecret: '' },
      });
      const { reference } = await pay(await createInvoice(), {
        gateway: 'Selcom',
      });
      expect(reference).toBeTruthy();
    });

    it('refuses an unknown gateway', async () => {
      const other = await request(app.getHttpServer())
        .put('/tanzania-payments/gateways/Unknown')
        .set(authHeaders())
        .send({ enabled: true, sandbox: true });
      expect(other.status).toBe(400);
    });

    it('needs a signed in user', async () => {
      await request(app.getHttpServer())
        .get('/tanzania-payments/gateways')
        .expect(401);
    });
  });

  describe.each(['AzamPay', 'ClickPesa', 'Selcom', 'Pesapal'])(
    '%s',
    (gateway) => {
      it('records the payment once, even when notified many times', async () => {
        const invoiceId = await createInvoice();
        const payment = await pay(invoiceId, { gateway });

        expect(payment.status).toBe('pending');
        expect(await dueAmount(invoiceId)).toBe(50000);

        orders.get(payment.reference).status = 'PAID';
        const body = callbackOf(gateway, payment.reference);
        const responses = await Promise.all([
          callback(gateway, body),
          callback(gateway, body),
          callback(gateway, body),
        ]);
        expect(responses.map((res) => res.status)).toEqual([200, 200, 200]);
        expect(await dueAmount(invoiceId)).toBe(0);

        const payments = await send(
          'get',
          `/sale-invoices/${invoiceId}/payments`,
        );
        expect(payments.data ?? payments).toHaveLength(1);
        expect((await check(payment.reference)).status).toBe('succeeded');
      });

      it('refuses a callback with a wrong token', async () => {
        const invoiceId = await createInvoice();
        const payment = await pay(invoiceId, { gateway });
        orders.get(payment.reference).status = 'PAID';

        const res = await callback(
          gateway,
          callbackOf(gateway, payment.reference),
          `/webhooks/tz-payments/${orgainzationId}/${gateway}/${'0'.repeat(64)}`,
        );
        expect(res.status).toBe(403);
        expect(await dueAmount(invoiceId)).toBe(50000);
      });
    },
  );

  describe('Forged and unusual callbacks', () => {
    it('ignores a success callback that the gateway does not confirm', async () => {
      const invoiceId = await createInvoice();
      const payment = await pay(invoiceId);

      await callback('ClickPesa', callbackOf('ClickPesa', payment.reference));
      expect(await dueAmount(invoiceId)).toBe(50000);
      expect((await check(payment.reference)).status).toBe('pending');
    });

    it.each([
      ['unsigned', { signature: undefined }],
      ['wrongly signed', { signature: Buffer.from('x').toString('base64') }],
    ])('refuses an %s AzamPay callback', async (_name, overrides) => {
      const invoiceId = await createInvoice();
      const payment = await pay(invoiceId, { gateway: 'AzamPay' });
      const res = await callback(
        'AzamPay',
        callbackOf('AzamPay', payment.reference, overrides),
      );
      expect(res.status).toBe(403);
      expect(await dueAmount(invoiceId)).toBe(50000);
    });

    it('refuses an AzamPay callback changed after it was signed', async () => {
      const invoiceId = await createInvoice();
      const payment = await pay(invoiceId, { gateway: 'AzamPay' });
      const body = callbackOf('AzamPay', payment.reference, {
        transactionstatus: 'failure',
      });
      const res = await callback('AzamPay', {
        ...body,
        transactionstatus: 'success',
      });
      expect(res.status).toBe(403);
      expect(await dueAmount(invoiceId)).toBe(50000);
    });

    it('keeps a payment with another amount for review', async () => {
      const invoiceId = await createInvoice();
      const payment = await pay(invoiceId);
      orders.set(payment.reference, { amount: 100, status: 'PAID' });

      await callback('ClickPesa', callbackOf('ClickPesa', payment.reference));
      const result = await check(payment.reference);

      expect(result.status).toBe('review');
      expect(result.message).toContain('100');
      expect(await dueAmount(invoiceId)).toBe(50000);
    });

    it('keeps money for review when the invoice was paid meanwhile', async () => {
      const invoiceId = await createInvoice();
      const first = await pay(invoiceId);
      const second = await pay(invoiceId);
      orders.get(first.reference).status = 'PAID';
      orders.get(second.reference).status = 'PAID';

      expect((await check(first.reference)).status).toBe('succeeded');
      expect((await check(second.reference)).status).toBe('review');
      expect(await dueAmount(invoiceId)).toBe(0);
    });
  });

  describe('Payments', () => {
    it('posts the money to the mobile money account', async () => {
      const invoiceId = await createInvoice(100000);
      const payment = await pay(invoiceId, { amount: 40000 });
      orders.get(payment.reference).status = 'PAID';
      await check(payment.reference);

      expect(await dueAmount(invoiceId)).toBe(60000);

      const payments = await send(
        'get',
        `/sale-invoices/${invoiceId}/payments`,
      );
      const [record] = payments.data ?? payments;
      const legs = (
        await fetchLegs(
          'PaymentReceive',
          record.payment_receive_id ?? record.payment_id,
          'accrual',
        )
      ).filter((leg) => leg.basis !== 'cash');

      expectBalanced(legs);
      expectLegs(legs, [
        { accountCode: '100030', debit: 40000 },
        { contactId: customerId, credit: 40000 },
      ]);
    });

    it('rounds up to whole shillings and still clears the invoice', async () => {
      const invoiceId = await createInvoice(1000.4);
      const payment = await pay(invoiceId);
      expect(payment.amount).toBe(1001);

      orders.get(payment.reference).status = 'PAID';
      expect((await check(payment.reference)).status).toBe('succeeded');
      expect(await dueAmount(invoiceId)).toBe(0);
    });

    it('shows a refused payment as failed', async () => {
      mode = 'reject';
      const invoiceId = await createInvoice();
      const res = await request(app.getHttpServer())
        .post(`/tanzania-payments/invoices/${invoiceId}/payments`)
        .set(authHeaders())
        .send({ gateway: 'ClickPesa', phone: '0754123456' });

      expect(res.status).toBe(400);
      expect(res.text).toContain('Insufficient balance');
      const [payment] = await send(
        'get',
        `/tanzania-payments/invoices/${invoiceId}/payments`,
      );
      expect(payment.status).toBe('failed');
    });

    it('waits when the gateway does not answer, then records the payment', async () => {
      mode = 'timeout';
      const invoiceId = await createInvoice();
      const payment = await pay(invoiceId);
      expect(payment.status).toBe('pending');

      mode = 'normal';
      orders.set(payment.reference, { amount: 50000, status: 'PAID' });
      expect((await check(payment.reference)).status).toBe('succeeded');
    });

    it('marks a cancelled payment as failed', async () => {
      const payment = await pay(await createInvoice());
      orders.get(payment.reference).status = 'FAILED';
      const result = await check(payment.reference);

      expect(result).toMatchObject({
        status: 'failed',
        message: 'Cancelled by customer',
      });
    });

    it('stops repeated prompts', async () => {
      const invoiceId = await createInvoice();
      for (let i = 0; i < 5; i++) await pay(invoiceId);
      await pay(invoiceId, {}, 429);
    });

    it('refuses wrong phones, amounts and currencies', async () => {
      const invoiceId = await createInvoice();
      await pay(invoiceId, { phone: '0812345678' }, 400);
      await pay(invoiceId, { amount: 50001 }, 400);
      await pay(invoiceId, { amount: -5 }, 400);

      const foreign = await createInvoice(100, await createCustomer('USD'));
      await pay(foreign, {}, 400);
    });
  });

  describe('Request formats', () => {
    it('signs the ClickPesa requests', async () => {
      const payment = await pay(await createInvoice());
      const { body } = sent.find(
        (item) =>
          item.url.endsWith('initiate-ussd-push-request') &&
          item.body.orderReference === payment.reference,
      );
      const { checksum, ...payload } = body;

      expect(payload).toEqual({
        amount: '50000',
        currency: 'TZS',
        orderReference: payment.reference,
        phoneNumber: '255754123456',
      });
      expect(checksum).toBe(clickPesaChecksum('check-key', payload));
      expect(payment.reference).toMatch(/^[A-Z0-9]{1,20}$/);
    });

    it('signs the Selcom requests', async () => {
      const payment = await pay(await createInvoice(), { gateway: 'Selcom' });
      const { headers, body } = sent.find(
        (item) =>
          item.url.endsWith('/wallet-payment') &&
          item.body.order_id === payment.reference,
      );
      expect(headers['Signed-Fields']).toBe('transid,order_id,msisdn');
      expect(headers.Digest).toBe(
        selcomDigest('selcom-secret', headers.Timestamp, body),
      );
      expect(headers.Timestamp).toMatch(/\+03:00$/);
    });

    it.each([
      ['0754123456', undefined, 'Mpesa'],
      ['0712123456', undefined, 'Tigo'],
      ['0784123456', undefined, 'Airtel'],
      ['0622123456', undefined, 'Halopesa'],
      ['0754123456', 'AzamPesa', 'Azampesa'],
    ])('sends %s on %s to AzamPay as %s', async (phone, network, provider) => {
      const payment = await pay(await createInvoice(), {
        gateway: 'AzamPay',
        phone,
        network,
      });
      const { body } = sent.find(
        (item) => item.body.externalId === payment.reference,
      );
      expect(body.provider).toBe(provider);
    });
  });

  describe('Shared invoice link', () => {
    it('lets a customer pay without an account', async () => {
      const invoiceId = await createInvoice();
      const link = await send(
        'post',
        `/sale-invoices/${invoiceId}/generate-link`,
        {
          publicity: 'public',
        },
      );
      const linkId = JSON.stringify(link).match(/payment\/([\w-]+)/)?.[1];
      const base = `/payment-links/${linkId}/mobile-payments`;
      const server = app.getHttpServer();

      const options = await request(server).get(`${base}/options`).expect(200);
      expect(options.body).toHaveLength(4);

      const payment = await request(server)
        .post(base)
        .send({ gateway: 'AzamPay', phone: '0712123456' })
        .expect(201);
      const { reference } = payment.body;

      await callback('AzamPay', callbackOf('AzamPay', reference)).expect(200);
      const result = await request(server)
        .post(`${base}/${reference}/check`)
        .expect(200);

      expect(result.body.status).toBe('succeeded');
      expect(await dueAmount(invoiceId)).toBe(0);
    });

    it('does not show payments of other invoices', async () => {
      const other = await pay(await createInvoice());
      const link = await send(
        'post',
        `/sale-invoices/${await createInvoice()}/generate-link`,
        { publicity: 'public' },
      );
      const linkId = JSON.stringify(link).match(/payment\/([\w-]+)/)?.[1];

      await request(app.getHttpServer())
        .post(
          `/payment-links/${linkId}/mobile-payments/${other.reference}/check`,
        )
        .expect(404);
    });
  });
});
