# Progress

Branch: `tanzania`. Plan: [PLAN.md](PLAN.md).

| Stage | Status |
| --- | --- |
| 1. VAT | Done and tested |
| 2. Tax identity | Done and tested |
| 3. Mark as paid with proof, WhatsApp, larger amounts | Done and tested |
| 3b. Online payments (optional extra) | Done. Hidden until a provider is set up. Tested against stand-in gateways only |
| 4. Withholding tax | Done and tested |
| 5. Swahili | Not started |
| 6. Offline desktop app | Not started. Local file storage is ready |
| 7. Payroll | Not started |
| 8. Counter sales | Not started |

## Next step

Start stage 5: the English and Swahili switch.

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

## Known limits

- Withholding tax is recorded when a payment is recorded. Expenses paid on the spot have no withholding yet, so use a bill.
- The withholding rates offered are in `containers/PaymentProof/constants.ts` (1 July 2026 rates). They only fill in the amount. Check them every July.
- The list of withheld tax has no PDF, only CSV. Certificates come from the TRA, not from this app.
- Files kept on the server (`ATTACHMENTS_LOCAL_PATH`) must be backed up together with the database.
- The WhatsApp invoice link only shows when the app runs on a public address. The browser test does not cover it.

- AzamPay cannot be asked about a payment afterwards, so it relies on its signed callback. The server must be reachable from the internet.
- Payments marked "review" have to be recorded by hand: another amount arrived, or the invoice was already paid.
- Gateway fees are not recorded yet. The full amount goes to Mobile Money Clearing.
- The generated API types and the `index.html` stylesheet from cdnjs matter for the offline stage: that file must be bundled.

- VAT is calculated before a discount given on the whole document. Use line discounts until this is changed.
- A credit note with a whole-document discount can be applied for more than its total (original behaviour).

## How to run the tests

Needs MariaDB, Redis and a seeded test company, as in `.github/workflows-upstream/server-tests.yml`, using `TZ` and `TZS`.

- Build first, then migrate: `pnpm build:server`, then `node dist/cli.js tenants:migrate:latest` in `packages/server`.
- `pnpm --filter @bigcapital/server test:e2e tz-`
