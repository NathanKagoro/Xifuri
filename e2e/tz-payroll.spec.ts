import { expect, test } from '@playwright/test';
import {
  authCookies,
  buildOrganization,
  generateCredentials,
  signInUser,
  signupUser,
  waitForOrganizationBuild,
} from './_auth';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';

test.use({ storageState: undefined });

test('pays everyone for a month', async ({ browser }) => {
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

  const context = await browser.newContext({
    viewport: { width: 1400, height: 1000 },
  });
  await context.addCookies(authCookies(session, 'localhost'));
  const page = await context.newPage();

  // Adds someone with a house allowance.
  await page.goto('/payroll/employees');
  await page
    .getByRole('button', { name: 'New employee' })
    .click({ timeout: 90000 });
  const dialog = page.locator('.bp6-dialog');
  await dialog.getByLabel('Name', { exact: true }).fill('Asha Juma');
  await dialog.getByLabel('TIN').fill('123-456-789');
  await dialog.getByLabel('Start date').fill('2026-01-01');
  await dialog.getByLabel('Basic salary').fill('1800000');
  await dialog.getByRole('button', { name: 'Add allowance' }).click();
  await dialog.getByLabel('Allowance', { exact: true }).fill('House');
  await dialog.getByLabel('Amount').fill('200000');
  await page.screenshot({ path: '/tmp/payroll-employee.png' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('cell', { name: 'Asha Juma' })).toBeVisible();

  // Starts the month, and takes an advance off.
  await page.goto('/payroll');
  await page.getByLabel('Month').fill('2026-07');
  await page.getByRole('button', { name: 'Start payroll' }).click();
  await expect(page.getByRole('heading', { name: 'July 2026' })).toBeVisible();
  const row = page.getByRole('row', { name: /Asha Juma/ });
  await expect(row).toContainText('1,432,000');

  await row.getByRole('cell', { name: 'Asha Juma', exact: true }).click();
  await dialog.getByRole('button', { name: 'Add deduction' }).click();
  await dialog.getByLabel('Deduction', { exact: true }).fill('Savings group');
  await dialog.getByLabel('Amount').last().fill('32000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('1,400,000');

  // Downloads the list for the TRA return.
  await page.getByRole('button', { name: 'Lists' }).click();
  const [list] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('PAYE and SDL return').click(),
  ]);
  expect(list.suggestedFilename()).toBe('payroll-paye-2026-07.csv');

  // Approves it, and pays the salaries.
  await page.getByRole('button', { name: 'Approve' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Approve' })
    .click();
  const payRow = page.locator('[data-testid="payment-salaries"]');
  await payRow.getByRole('button', { name: 'Mark as paid' }).click();
  await dialog.getByLabel('Paid from').selectOption({ index: 1 });
  await dialog.getByLabel('Payment ID').fill('FT-2026-07');
  await dialog.getByRole('button', { name: 'Mark as paid' }).click();
  await expect(payRow).toContainText('FT-2026-07');
  await expect(page.locator('[data-testid="payment-paye"]')).toContainText(
    'Due 7 Aug 2026',
  );
  await page.screenshot({ path: '/tmp/payroll-run.png', fullPage: true });

  await page.goto('/payroll/rates');
  await expect(page.getByText('From July 2023')).toBeVisible();
  await page.screenshot({ path: '/tmp/payroll-rates.png', fullPage: true });

  // The same in Swahili.
  await page.getByRole('button', { name: 'Kiswahili' }).click();
  await expect(page.getByText('Viwango vinavyotumika')).toBeVisible({
    timeout: 60000,
  });
  await context.close();
});
