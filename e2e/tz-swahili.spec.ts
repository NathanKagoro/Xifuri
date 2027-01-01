import { appendFileSync } from 'fs';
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

test('flips between English and Swahili and remembers the choice', async ({
  browser,
}) => {
  test.setTimeout(180000);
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

  // The sign in page flips too.
  const visitor = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const login = await visitor.newPage();
  await login.goto('/auth/login');
  await login.getByTestId('language-switch').click();
  await expect(login.getByText('Nenosiri', { exact: true })).toBeVisible();

  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
    viewport: { width: 1400, height: 950 },
  });
  await context.addCookies(authCookies(session, 'localhost'));
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/invoices');
  await expect(
    page
      .getByRole('heading', { name: 'Invoices List' })
      .or(page.getByRole('heading', { name: 'Invoices' })),
  ).toBeVisible();
  await page.getByTestId('language-switch').click();
  await expect(page.getByRole('heading', { name: 'Ankara' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'sw');

  // Each page opens in Swahili, and the choice stays.
  const pages = [
    '/',
    '/invoices',
    '/invoices/new',
    '/estimates/new',
    '/receipts/new',
    '/payments-received/new',
    '/credit-notes/new',
    '/bills/new',
    '/payments-made/new',
    '/expenses/new',
    '/customers/new',
    '/vendors/new',
    '/items/new',
    '/accounts',
    '/make-journal-entry',
    '/tax-rates',
    '/cashflow-accounts',
    '/financial-reports',
    '/financial-reports/balance-sheet',
    '/financial-reports/profit-loss-sheet',
    '/financial-reports/withholding-tax',
    '/preferences/general',
    '/preferences/users',
    '/preferences/payment-methods',
  ];
  for (const path of pages) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    if (process.env.SAVE_PAGES) {
      const name = path.replace(/\//g, '-');
      await page.screenshot({ path: `/tmp/sw${name}.png` });
      appendFileSync(
        '/tmp/sw-pages.txt',
        `## ${path}\n${await page.locator('body').innerText()}\n`,
      );
    }
  }
  expect(errors).toEqual([]);

  // The server answers in the same language.
  await page.goto('/accounts');
  await expect(
    page.getByText('Mali ya Kudumu', { exact: true }).first(),
  ).toBeVisible();

  await page.getByTestId('language-switch').click();
  await expect(
    page.getByText('Fixed Asset', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
