# Progress

Branch: `tanzania`. Plan: [PLAN.md](PLAN.md).

| Stage | Status |
| --- | --- |
| 1. VAT | Done and tested |
| 2. Tax identity | Done and tested |
| 3. Mark as paid with proof, WhatsApp, larger amounts | Done and tested |
| 3b. Online payments (optional extra) | Done. Hidden until a provider is set up. Tested against stand-in gateways only |
| 4. Withholding tax (payments and expenses) | Done and tested |
| 5. Swahili | Done and tested. Wording still needs a check by an accountant who works in Swahili |
| 6a. Office computer (whole app on one Windows computer) | Done. Tested on Windows by the Office installer workflow |
| 6b. Online with an offline mode | Done and tested. Needs https. Only new invoices can be made without internet |
| 7. Payroll | Not started |
| 8. Counter sales | Not started |

## Next step

Start stage 7: payroll. Fetch the PAYE bands again first.

Stage 3b follow-up, only if a client wants online payments: put each provider's sandbox keys under Preferences, Payment Methods,
register the callback address shown there, and make one real test payment per network. ClickPesa has no separate
test address, so its test mode uses the same one as live.

## Bugs found in the original code and fixed

- An invoice mixing taxed and untaxed lines charged no VAT.
- A line discount on an invoice left the ledger unbalanced, and VAT ignored the discount.
- Removing VAT while editing an invoice still charged it.

- Receipts and credit notes showed totals without VAT in lists, emails and PDFs.
- The public payment page named Bigcapital as the company charging the customer, and did not fit a phone.

- The reference typed on a supplier payment was never saved.
- Warehouse transfers of any item with a known cost were refused.
- An invite that could not be emailed stopped the whole server.
- A number typed by hand stopped every automatic invoice that reached it, including recurring ones. Used numbers are now skipped.

## Known limits

- Swahili covers the app and its reports. Invoices, PDFs and customer emails stay in English (labels can be changed per template).
- Starting data (account names, the sample tax rates) is created in English. Each office can rename it.
- The withholding rates offered are in `containers/PaymentProof/constants.ts` (1 July 2026 rates). They only fill in the amount. Check them every July.
- The list of withheld tax has no PDF, only CSV. Certificates come from the TRA, not from this app.
- Files kept on the server (`ATTACHMENTS_LOCAL_PATH`) must be backed up together with the database.
- The WhatsApp invoice link only shows when the app runs on a public address. The browser test does not cover it.

- AzamPay cannot be asked about a payment afterwards, so it relies on its signed callback. The server must be reachable from the internet.
- Payments marked "review" have to be recorded by hand: another amount arrived, or the invoice was already paid.
- Gateway fees are not recorded yet. The full amount goes to Mobile Money Clearing.

- VAT is calculated before a discount given on the whole document. Use line discounts until this is changed.
- A credit note with a whole-document discount can be applied for more than its total (original behaviour).

## Offline

Office computer: see [packages/office](../../packages/office/README.md).

Online with an offline mode (`packages/webapp/src/offline`):

- `worker.js` saves the app and the answers that were read. The build fills in the list of files.
- `outbox.ts` keeps new invoices on the device. `send.ts` sends them when there is internet, each with an idempotency key,
  so a lost answer never makes a second invoice. The server remembers the keys for 14 days.
- The number is given when the invoice arrives, so two people without internet never use the same one.
- An invoice that the server refuses stays in the top bar until someone opens and fixes it.
- Other changes (payments, customers, edits) need internet.
- What was read is removed when the user signs out. Invoices that were not sent stay.
- Browsers only allow this on https. On an office computer it is turned off.
- Test: `e2e/tz-offline.spec.ts`. It needs the built webapp, see the top of the file.

## Swahili

- Screens: `packages/webapp/src/lang/sw/index.json`. Words written in the code: `sw/phrases.json`, used through `tx()` in `lang/locale.ts`.
- Server: `packages/server/src/i18n/sw`. `swahili.spec.ts` fails when a phrase or a placeholder is missing.
- Files in `ee` folders are left as they are, so a few of their labels stay in English.

## How to run the tests

Needs MariaDB, Redis and a seeded test company, as in `.github/workflows-upstream/server-tests.yml`, using `TZ` and `TZS`.

- Build first, then migrate: `pnpm build:server`, then `node dist/cli.js tenants:migrate:latest` in `packages/server`.
- `pnpm --filter @bigcapital/server test:e2e tz-`
