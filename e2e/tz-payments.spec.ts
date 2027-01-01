import { expect, test } from '@playwright/test';
import {
  authCookies,
  buildOrganization,
  generateCredentials,
  signInUser,
  signupUser,
  waitForOrganizationBuild,
} from './_auth';
import { createItemViaApi } from './_api';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';

// Needs a server whose ClickPesa requests are answered by a stand-in gateway.
test.skip(!process.env.TZ_FAKE_GATEWAY, 'Needs the stand-in payment gateway.');
test.use({ storageState: undefined });

test('sets up a provider, then gets paid from the app and the shared link', async ({
  browser,
}) => {
  test.setTimeout(150000);
  const credentials = generateCredentials();
  await signupUser(apiBase, credentials);
  const session = await signInUser(apiBase, credentials);
  const jobId = await buildOrganization(apiBase, session, {
    name: 'Karibu Office Supplies',
    location: 'TZ',
    base_currency: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    fiscal_year: 'july',
    language: 'en',
  });
  await waitForOrganizationBuild(apiBase, session, jobId);

  const auth = {
    accessToken: session.accessToken,
    organizationId: session.organizationId,
  } as any;
  const headers = {
    Authorization: `Bearer ${session.accessToken}`,
    'organization-id': session.organizationId,
  };
  const context = await browser.newContext();
  await context.addCookies(authCookies(session, 'localhost'));
  const page = await context.newPage();

  const customerResponse = await page.request.post(`${apiBase}/api/customers`, {
    headers,
    data: {
      displayName: 'Mwanza Traders',
      customerType: 'business',
      currencyCode: 'TZS',
    },
  });
  const customer = await customerResponse.json();
  const item = await createItemViaApi(apiBase, auth, {
    name: 'Consulting',
    type: 'service',
  });
  /** Creates a delivered invoice. */
  const createInvoice = async () => {
    const res = await page.request.post(`${apiBase}/api/sale-invoices`, {
      headers,
      data: {
        customerId: customer.id,
        invoiceDate: '2026-12-01',
        dueDate: '2026-12-31',
        delivered: true,
        entries: [{ index: 1, itemId: item.id, quantity: 1, rate: 250000 }],
      },
    });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  };

  // Online payments stay out of sight until a provider is set up.
  const openMenu = () =>
    page
      .locator('[class*="drawer"] button:has([data-icon="more-vert"])')
      .click();
  const invoiceId = await createInvoice();
  await page.goto('/invoices');
  await page.getByText('Mwanza Traders').first().click();
  await openMenu();
  await expect(page.getByText('Convert to Credit Note')).toBeVisible();
  await expect(page.getByText('Request mobile payment')).toHaveCount(0);

  // Settings.
  await page.goto('/preferences/payment-methods');
  await page.getByTestId('gateway-setup-ClickPesa').click();
  await page.locator('#tz-clientId').fill('client');
  await page.locator('#tz-apiKey').fill('key');
  await page.getByText('Accept payments', { exact: true }).click();
  await page.getByRole('button', { name: 'Save' }).last().click();
  await expect(page.getByText('On', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/gateways.png' });

  // From the invoice.
  await page.goto('/invoices');
  await page.getByText('Mwanza Traders').first().click();
  await openMenu();
  await page.getByText('Request mobile payment').click();
  await page.locator('#tz-phone').fill('0754123456');
  await page.screenshot({ path: '/tmp/request.png' });
  await page.getByRole('button', { name: 'Send payment request' }).click();
  await expect(page.getByText('Check the phone')).toBeVisible();
  await expect(page.getByText('Payment received.')).toBeVisible({
    timeout: 20000,
  });
  const paid = await page.request.get(
    `${apiBase}/api/sale-invoices/${invoiceId}`,
    { headers },
  );
  expect(Number((await paid.json()).due_amount)).toBe(0);

  // From the shared link, on a phone, without an account.
  const secondId = await createInvoice();
  const link = await page.request.post(
    `${apiBase}/api/sale-invoices/${secondId}/generate-link`,
    { headers, data: { publicity: 'public' } },
  );
  const linkId = (await link.text()).match(/payment\/([\w-]+)/)?.[1];
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const portal = await phone.newPage();
  await portal.goto(`/payment/${linkId}`);
  await portal.locator('#tz-phone').fill('0712123456');
  await portal.screenshot({ path: '/tmp/portal.png', fullPage: true });
  const pageWidth = await portal.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(pageWidth).toBeLessThanOrEqual(390);
  await expect(portal.getByText('Bigcapital')).toHaveCount(0);
  await portal.getByRole('button', { name: 'Send payment request' }).click();
  await expect(portal.getByText('Payment received.')).toBeVisible({
    timeout: 20000,
  });
});
