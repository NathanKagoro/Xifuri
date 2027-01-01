import { expect, test } from '@playwright/test';
import {
  createCustomerViaApi,
  createItemViaApi,
  createTaxRateViaApi,
  readApiAuth,
} from './_api';
import { selectEntryItem } from './_invoices';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const stamp = Date.now();
const itemName = `VAT item ${stamp}`;
const vatCode = `VAT${String(stamp).slice(-5)}`;

test.beforeAll(async () => {
  const auth = readApiAuth();
  await createItemViaApi(apiBase, auth, {
    name: itemName,
    type: 'service',
    sellPrice: 100000,
    costPrice: 100000,
  });
  await createTaxRateViaApi(apiBase, auth, {
    name: 'VAT 18',
    code: vatCode,
    rate: 18,
  });
});

for (const form of ['receipts', 'credit-notes', 'vendor-credits']) {
  test(`adds VAT to the total on ${form}`, async ({ page }) => {
    await page.goto(`/${form}/new`);
    await selectEntryItem(page, itemName);

    const headers = await page.locator('.thead .th').allInnerTexts();
    const taxColumn = headers.findIndex((text) => /tax rate/i.test(text));
    const taxInput = page
      .locator('.tbody .tr')
      .first()
      .locator('.td')
      .nth(taxColumn)
      .locator('input');
    await taxInput.click();
    await taxInput.pressSequentially(vatCode);
    await page
      .getByRole('menuitem', { name: /VAT 18/ })
      .first()
      .click();

    await expect(
      page.locator('.title', { hasText: 'VAT 18 [18%]' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Inclusive of Tax' }).click();
    await page.getByText('Exclusive of Tax').last().click();
    await expect(page.getByText(/118,000/).first()).toBeVisible();
    await page.screenshot({ path: `/tmp/${form}.png` });
  });
}
