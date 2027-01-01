# Progress

Branch: `tanzania`. Plan: [PLAN.md](PLAN.md).

| Stage | Status |
| --- | --- |
| 1. VAT | Done and tested |
| 2. Tax identity | Done and tested |
| 3. Online payments | Server done and tested against fake gateways. Screens next, then real sandbox keys |
| 4. Withholding tax | Not started |
| 5. Swahili | Not started |
| 6. Payroll, SMS, large amounts | Not started |
| 7. Offline desktop app | Not started |
| 8. Counter sales | Not started |

## Next step

Payment screens in `packages/webapp`: gateway settings, request payment from an invoice, pay from the shared link.

## Bugs found in the original code and fixed

- An invoice mixing taxed and untaxed lines charged no VAT.
- A line discount on an invoice left the ledger unbalanced, and VAT ignored the discount.
- Removing VAT while editing an invoice still charged it.

## Known limits

- VAT is calculated before a discount given on the whole document. Use line discounts until this is changed.
- A credit note with a whole-document discount can be applied for more than its total (original behaviour).

## How to run the tests

Needs MariaDB, Redis and a seeded test company, as in `.github/workflows-upstream/server-tests.yml`, using `TZ` and `TZS`.

- Build first, then migrate: `pnpm build:server`, then `node dist/cli.js tenants:migrate:latest` in `packages/server`.
- `pnpm --filter @bigcapital/server test:e2e tz-`
