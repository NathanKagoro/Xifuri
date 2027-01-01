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

test.use({ storageState: undefined });

test('marks an invoice as paid with proof and withheld tax, and opens WhatsApp', async ({
  browser,
}) => {
  test.setTimeout(150000);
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

  const headers = {
    Authorization: `Bearer ${session.accessToken}`,
    'organization-id': session.organizationId,
  };
  const context = await browser.newContext();
  await context.addCookies(authCookies(session, 'localhost'));
  const page = await context.newPage();
  const post = async (path: string, data: Record<string, any>) => {
    const res = await page.request.post(`${apiBase}/api${path}`, {
      headers,
      data,
    });
    expect(res.ok(), await res.text()).toBe(true);
    return res.json();
  };

  const customer = await post('/customers', {
    displayName: 'Mwanza Traders',
    customerType: 'business',
    currencyCode: 'TZS',
    workPhone: '0754 123 456',
    taxNumber: '123-456-789',
  });
  const item = await createItemViaApi(
    apiBase,
    {
      accessToken: session.accessToken,
      organizationId: session.organizationId,
    } as any,
    { name: 'Consulting', type: 'service' },
  );
  const { id: taxRateId } = await post('/tax-rates', {
    name: 'VAT',
    rate: 18,
    code: 'VAT18',
    active: true,
  });
  const invoice = await post('/sale-invoices', {
    customerId: customer.id,
    invoiceDate: '2026-12-01',
    dueDate: '2026-12-31',
    delivered: true,
    entries: [
      { index: 1, itemId: item.id, quantity: 1, rate: 1000000, taxRateId },
    ],
  });

  await page.goto('/invoices');
  await page.getByText('Mwanza Traders').first().click();

  // WhatsApp opens with the message filled in. Nothing is sent from here.
  await page.getByRole('button', { name: 'WhatsApp' }).click();
  await expect(page.locator('#whatsapp-message')).toHaveValue(
    /Mwanza Traders[\s\S]*Karibu Consulting[\s\S]*1,180,000/,
  );
  await page.screenshot({ path: '/tmp/whatsapp.png' });
  await expect(
    page.getByRole('button', { name: 'Open WhatsApp' }),
  ).toHaveAttribute('href', /^https:\/\/wa\.me\/255754123456\?text=Hello/);
  await page
    .getByRole('dialog', { name: 'Send by WhatsApp' })
    .getByRole('button', { name: 'Close' })
    .click();

  // Marks the invoice as paid.
  await page.getByRole('button', { name: 'Mark as paid' }).click();
  const dialog = page.locator('.dialog--quick-payment-receive');
  await dialog.getByPlaceholder('Select Account').click();
  await page.getByText('Bank Account', { exact: true }).first().click();
  await dialog.getByText('Select', { exact: true }).click();
  await page.getByText('Mobile money', { exact: true }).click();
  await dialog
    .locator('input[name="referenceNo"]')
    .fill('MP261210.1200.A12345');
  await dialog.getByRole('button', { name: 'Upload attachments' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'slip.png',
    mimeType: 'image/png',
    buffer: Buffer.from('slip'),
  });
  await expect(page.getByText('slip.png')).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Upload attachments (1)' }),
  ).toBeVisible();
  await dialog.getByText('The customer withheld tax').click();
  const rates = dialog.getByLabel('Rate');
  await rates.first().selectOption('5');
  await rates.last().selectOption('6');
  await expect(dialog.getByTestId('bank-amount')).toContainText('1,070,000');
  await page.screenshot({ path: '/tmp/mark-paid.png' });
  const saved = page.waitForResponse(
    (res) =>
      res.url().includes('/api/payments-received') &&
      res.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: 'Save' }).click();
  expect((await saved).status()).toBe(201);

  const res = await page.request.get(
    `${apiBase}/api/sale-invoices/${invoice.id}`,
    { headers },
  );
  expect(Number((await res.json()).due_amount)).toBe(0);

  // The payment history shows the payment ID and the proof.
  await page.getByRole('tab', { name: /payment/i }).click();
  await expect(page.getByText('MP261210.1200.A12345').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'View' }).first(),
  ).toBeVisible();
  await page.screenshot({ path: '/tmp/history.png' });

  // Rent paid on the spot, with 10% withheld for the TRA.
  const expense = await post('/expenses', {
    paymentAccountId: 1000,
    paymentDate: new Date().toISOString().slice(0, 10),
    publish: false,
    categories: [{ index: 1, expenseAccountId: 1021, amount: 1000000 }],
  });
  await page.goto(`/expenses/${expense.id}/edit`);
  await page.getByText('Withhold tax from this payment').click();
  await page.getByLabel('Rate').first().selectOption('10');
  await expect(page.getByTestId('bank-amount')).toContainText('900,000');
  await page
    .locator('input[name="withholdingPayeeName"]')
    .fill('Kariakoo Properties');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/expenses$/);

  // The report lists the withheld tax.
  await page.goto('/financial-reports/withholding-tax');
  const group = page.getByTestId('withholding-customers');
  await expect(group).toContainText('Mwanza Traders');
  await expect(group).toContainText('123-456-789');
  await expect(group).toContainText('50,000');
  await expect(group).toContainText('60,000');
  await expect(page.getByTestId('withholding-suppliers')).toContainText(
    /Kariakoo Properties[\s\S]*100,000/,
  );
  await page.screenshot({ path: '/tmp/wht-report.png' });
});
