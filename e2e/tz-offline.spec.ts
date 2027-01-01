import http from 'http';
import { expect, Page, test } from '@playwright/test';
import {
  authCookies,
  buildOrganization,
  generateCredentials,
  signInUser,
  signupUser,
  waitForOrganizationBuild,
} from './_auth';
import { selectCustomer, selectEntryItem } from './_invoices';

/**
 * Needs the built webapp, since the offline worker is only in the build. Start
 * the server with WEBAPP_DIR=packages/webapp/dist, and set OFFLINE_TEST=1.
 */
const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const PORT = 4100;
const app = `http://localhost:${PORT}`;

test.skip(!process.env.OFFLINE_TEST, 'Needs the built webapp');
test.use({ storageState: undefined });

/** Stands between the browser and the server, to cut the connection. */
class Connection {
  private server?: http.Server;
  /** Takes the request to the server, but loses the answer. */
  loseInvoiceAnswers = false;

  async start() {
    const target = new URL(apiBase);
    this.server = http.createServer((req, res) => {
      const proxied = http.request(
        {
          host: target.hostname,
          port: target.port,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (answer) => {
          if (
            this.loseInvoiceAnswers &&
            req.method === 'POST' &&
            req.url === '/api/sale-invoices'
          ) {
            answer.resume().on('end', () => req.socket.destroy());
            return;
          }
          res.writeHead(answer.statusCode ?? 500, answer.headers);
          answer.pipe(res);
        },
      );
      proxied.on('error', () => res.destroy());
      req.pipe(proxied);
    });
    await new Promise<void>((resolve) => this.server?.listen(PORT, resolve));
  }

  async cut() {
    const closed = new Promise((resolve) => this.server?.close(resolve));
    this.server?.closeAllConnections();
    await closed;
  }
}

test('makes invoices without internet and sends each of them once', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const credentials = generateCredentials();
  await signupUser(apiBase, credentials);
  const session = await signInUser(apiBase, credentials);
  const jobId = await buildOrganization(apiBase, session, {
    name: 'Karibu Consulting',
    location: 'TZ',
    base_currency: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    fiscal_year: 'july',
    language: 'en',
  });
  await waitForOrganizationBuild(apiBase, session, jobId);

  const context = await browser.newContext();
  const headers = {
    Authorization: `Bearer ${session.accessToken}`,
    'organization-id': session.organizationId,
  };
  const post = async (path: string, data: Record<string, any>) => {
    const res = await context.request.post(`${apiBase}/api${path}`, {
      headers,
      data,
    });
    expect(res.ok(), await res.text()).toBe(true);
    return res.json();
  };
  const getInvoices = async () => {
    const res = await context.request.get(`${apiBase}/api/sale-invoices`, {
      headers,
    });
    return (await res.json()).data as { total: number; invoice_no: string }[];
  };

  await post('/customers', {
    displayName: 'Mwanza Traders',
    customerType: 'business',
    currencyCode: 'TZS',
  });
  const accounts = await (
    await context.request.get(`${apiBase}/api/accounts`, { headers })
  ).json();
  const item = await post('/items', {
    name: 'Ushauri',
    type: 'service',
    sellable: true,
    sellPrice: 100000,
    sellAccountId: accounts.accounts.find(
      (account: any) => account.account_type === 'income',
    ).id,
  });

  const connection = new Connection();
  await connection.start();
  await context.addCookies(authCookies(session, 'localhost'));
  const page: Page = await context.newPage();

  const makeInvoice = async (quantity: string) => {
    await page.goto(`${app}/invoices/new`);
    await selectCustomer(page, 'Mwanza Traders');
    await selectEntryItem(page, 'Ushauri');
    const quantityInput = page.getByRole('spinbutton').first();
    await quantityInput.fill(quantity);
    await quantityInput.blur();
    await page.getByRole('button', { name: /Save & Deliver/i }).click();
  };
  const status = page.locator('[data-testId="offline-status"]');

  // The first visit saves the app, and what an invoice needs.
  await page.goto(app);
  await page.waitForFunction(() => localStorage.getItem('offline:warmed'), {
    timeout: 90000,
  });
  await expect(status).toBeHidden();

  // Without internet the app still opens, on a page never seen before.
  await connection.cut();
  await makeInvoice('2');
  await expect(
    page.getByText(/The invoice is kept on this device/),
  ).toBeVisible();
  await expect(status).toHaveText(/To send: 1/);
  expect(await getInvoices()).toHaveLength(0);
  await expect(page.getByText('New Invoice').first()).toBeVisible();

  // It stays after the browser was closed.
  await page.reload();
  await expect(status).toHaveText(/To send: 1/, { timeout: 30000 });
  await status.click();
  await expect(page.getByText('Mwanza Traders')).toBeVisible();
  await expect(page.getByText(/200,000/)).toBeVisible();
  await page.screenshot({ path: '/tmp/offline.png' });

  // The internet returns.
  await connection.start();
  await page.reload();
  await expect
    .poll(async () => (await getInvoices()).map(({ total }) => total), {
      timeout: 90000,
    })
    .toEqual([200000]);
  await expect(status).toBeHidden();

  // The server gets the next one, but the answer is lost on the way.
  connection.loseInvoiceAnswers = true;
  await makeInvoice('3');
  await expect(status).toHaveText(/To send: 1/, { timeout: 30000 });
  await expect.poll(async () => (await getInvoices()).length).toBe(2);

  connection.loseInvoiceAnswers = false;
  await page.reload();
  await expect(page.getByText('Invoices sent from this device: 1')).toBeVisible(
    {
      timeout: 90000,
    },
  );
  await expect(status).toBeHidden();
  const invoices = await getInvoices();
  expect(invoices.map(({ total }) => total).sort()).toEqual([200000, 300000]);
  expect(new Set(invoices.map(({ invoice_no }) => invoice_no)).size).toBe(2);

  // One that the server refuses waits until it is fixed.
  await connection.cut();
  await makeInvoice('4');
  await expect(status).toHaveText(/To send: 1/, { timeout: 30000 });
  const inactive = await context.request.delete(
    `${apiBase}/api/items/${item.id}`,
    { headers },
  );
  expect(inactive.ok()).toBe(false);
  await context.request.put(`${apiBase}/api/transactions-locking/lock`, {
    headers,
    data: {
      module: 'sales',
      lockToDate: '2099-12-31',
      reason: 'Closed',
    },
  });
  await connection.start();
  await page.reload();
  await status.click();
  await expect(page.getByText(/Not accepted:/)).toBeVisible({
    timeout: 90000,
  });
  await page.screenshot({ path: '/tmp/offline-refused.png' });
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText(/400,000/).first()).toBeVisible();

  // Nothing to read stays after signing out. The invoice does.
  await page.goto(app);
  await page.locator('.dashboard__topbar-user button').click();
  await page.getByText('Logout').click();
  await expect(page.getByText(/Invoices not sent yet: 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Logout' }).click();
  await page.waitForURL(/auth\/login/);
  const saved = await page.evaluate(async () => {
    const cache = await caches.open('offline-data');
    return (await cache.keys()).map(({ url }) => new URL(url).pathname);
  });
  expect(saved.filter((path) => path !== '/api/auth/meta')).toEqual([]);
  await connection.cut();
  await context.close();
});
