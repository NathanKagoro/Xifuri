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

test('guides a new user through every lesson', async ({ browser }) => {
  test.setTimeout(420000);
  const credentials = generateCredentials();
  await signupUser(apiBase, credentials);
  const session = await signInUser(apiBase, credentials);
  const jobId = await buildOrganization(apiBase, session, {
    name: 'Karibu Consulting',
    location: 'TZ',
    base_currency: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    fiscal_year: 'january',
    language: 'en',
  });
  await waitForOrganizationBuild(apiBase, session, jobId);

  const context = await browser.newContext({
    viewport: { width: 1360, height: 860 },
  });
  await context.addCookies(authCookies(session, 'localhost'));
  const page = await context.newPage();
  page.setDefaultTimeout(40000);
  const guide = page.getByRole('region', { name: 'Tutorial' });
  const ring = page.locator('[class*="ring"][aria-hidden]');
  const dialog = page.locator('.bp6-dialog');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).first();
  const next = () =>
    guide.getByRole('button', { name: /^(Next|Skip|Finish)$/ }).click();
  const says = (words: string | RegExp) =>
    expect(guide).toContainText(words, { timeout: 30000 });
  const picture = async (name: string) => {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `/tmp/tutorial-${name}.png` });
  };
  const start = (name: string) => guide.getByRole('button', { name }).click();

  // The homepage offers it to someone new.
  await page.goto('/');
  await expect(page.getByText('New here?')).toBeVisible({ timeout: 90000 });
  await picture('invite');
  await button('Start').click();
  await picture('list');

  await start('Set up your company');
  await says('Fill in your TIN');
  await expect(ring).toBeVisible();
  await picture('company');
  await next();
  await says('Upload your logo');
  await button('Submit').click();
  await expect(
    page.getByText('Organization branding has been updated.'),
  ).toBeVisible();
  await next();
  await says('registered for VAT');
  await button('New Tax Rate').click();
  await says('Name it VAT');
  await dialog.locator('input[name="name"]').fill('VAT');
  await dialog.locator('input[name="code"]').fill('VAT18');
  await dialog.locator('input[name="rate"]').fill('18');
  await picture('vat');
  await dialog.locator('button[type="submit"]').click();

  // Finishing a lesson shows the list again.
  await start('Add a customer');
  await says('Type the name of the company');
  await page.getByTestId('customer-company-name-input').fill('Mwanza Traders');
  await page.getByTestId('customer-display-name-select').click();
  await page.getByRole('menuitem', { name: 'Mwanza Traders' }).first().click();
  await picture('customer');
  await next();
  await says('Add the email and phone');
  await page.locator('input[name="workPhone"]').fill('0754 123 456');
  await next();
  await button('Save').click();

  await start('Add what you sell');
  await says('Type what you sell');
  await page.locator('input[name="name"]').fill('Consulting');
  await next();
  await page.locator('input[name="sellPrice"]').fill('1000000');
  await page.getByRole('button', { name: 'Select Account' }).first().click();
  await page
    .getByRole('menuitem', { name: /Sales of Service Income/ })
    .first()
    .click();
  await picture('item');
  await next();
  await says('never buy it');
  await expect(ring).toBeVisible();
  await page.locator('input[name="purchasable"]').uncheck({ force: true });
  await next();
  await button('Save').click();

  await start('Make an invoice');
  await says('Choose the customer');
  await page.getByTestId('invoice-customer-select').click();
  await page.getByRole('menuitem', { name: 'Mwanza Traders' }).first().click();
  await next();
  await says('Choose Exclusive of Tax');
  await expect(ring).toBeVisible();
  await page.getByRole('button', { name: 'Inclusive of Tax' }).click();
  await page.getByRole('menuitem', { name: 'Exclusive of Tax' }).click();
  await next();
  const entry = page.getByPlaceholder('Enter an item...').first();
  await entry.click();
  await entry.pressSequentially('Consulting');
  await page.getByRole('menuitem', { name: 'Consulting' }).first().click();
  await picture('invoice');
  await next();
  await says('You can give a discount');
  await picture('total');
  await next();
  await says('Click Save & Deliver');
  await picture('invoice-save');
  await button('Save & Deliver').click();

  await start('Send it and get paid');
  await says('Click the invoice');
  await page.getByText('Mwanza Traders').first().click();
  await says('Nothing is sent until you send it');
  await expect(ring).toBeVisible();
  await picture('send');

  // The drawer stays open when the tutorial is used.
  await next();
  await says('Has the customer paid?');
  await button('Mark as paid').click();
  await says('Type the M-Pesa code');
  const deposit = dialog.getByPlaceholder('Select Account');
  await deposit.click();
  await deposit.pressSequentially('Bank Account');
  await page
    .getByRole('menuitem', { name: /Bank Account/ })
    .first()
    .click();
  await dialog.locator('input[name="referenceNo"]').fill('RK12ABCD34');
  await picture('paid');
  await dialog.getByRole('button', { name: 'Save' }).click();

  await start('Record an expense');
  await says('Choose where the money came from');
  await page.getByTestId('expense-payment-account-select').click();
  await page
    .getByRole('menuitem', { name: /Petty Cash/ })
    .first()
    .click();
  await next();
  const category = page.getByPlaceholder('Search...').first();
  await category.click();
  await category.pressSequentially('Rent');
  await page.getByRole('menuitem', { name: /Rent/ }).first().click();
  const amount = page.getByTestId('expense-entry-amount-input').first();
  await amount.fill('200000');
  await amount.press('Tab');
  await picture('expense');
  await next();
  await button('Save and Publish').click();

  await start('Pay your employees');
  await says('Payroll is only for you');
  await button('New employee').click();
  await says('Fill in the name');
  await dialog.getByLabel('Name', { exact: true }).fill('Asha Juma');
  await dialog.getByLabel('Start date').fill('2026-01-01');
  await dialog.getByLabel('Basic salary').fill('1000000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await says('Choose the month');
  await button('Start payroll').click();
  await says('Check each person');
  await expect(ring).toBeVisible();
  await picture('payroll');
  await next();
  await says('Is everything right?');
  await button('Approve').click();
  await page
    .locator('.bp6-alert')
    .getByRole('button', { name: 'Approve' })
    .click();
  await says('After you pay');
  await picture('payroll-pay');

  // Somewhere else, it offers the way back.
  await page.getByText('Homepage').first().click();
  await guide.getByRole('button', { name: 'Take me back there' }).click();
  await expect(page).toHaveURL(/\/payroll$/);
  await next();

  await start('See how you are doing');
  await says('Open Profit/Loss Report');
  await next();
  await says('Click Customize Report');
  await expect(ring).toBeVisible();
  await picture('reports');
  await next();

  // It remembers where it was after a reload, and what is done.
  await start('Invite your team');
  await says('Click Invite User');
  await page.reload();
  await says('Click Invite User');
  await next();
  await says('You did every lesson');
  await picture('done');
  await guide.getByRole('button', { name: 'Close the tutorial' }).click();
  await expect(guide).toBeHidden();

  // The homepage does not ask again, and Help still has it, in Swahili too.
  await page.goto('/');
  await expect(page.getByTestId('dashboard-topbar').locator('h1')).toHaveText(
    'Karibu Consulting',
    { timeout: 60000 },
  );
  await expect(page.getByText('New here?')).toBeHidden();
  await page.getByTestId('language-switch').click();
  await page.getByRole('button', { name: 'Msaada' }).click();
  await page.getByRole('menuitem', { name: 'Mafunzo' }).click();
  const mafunzo = page.getByRole('region', { name: 'Mafunzo' });
  await mafunzo.getByRole('button', { name: 'Tengeneza ankara' }).click();
  await mafunzo.getByRole('button', { name: 'Endelea' }).click();
  await expect(mafunzo).toContainText('Chagua Kodi Haijajumuishwa');
  await expect(ring).toBeVisible();
  await picture('swahili');
});
