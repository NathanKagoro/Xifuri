# Tanzania edition: plan

For formal offices that mostly invoice. Each stage ends with automated tests, a commit and a push.
Current status is in [PROGRESS.md](PROGRESS.md).

## Decisions

- **TRA link:** not needed for the app to work. Clients keep using their own EFD or VFD and record the receipt number here. A VFD provider can be connected later.
- **Payments:** each client uses their own merchant account. Money never passes through us.
- **A payment is only recorded after the gateway confirms it.** Callbacks are checked, matched on reference and amount, and applied once.
- **Tax rates are settings, not code**, because they change every July.
- **No new code goes in `EE` or `ee` folders.**

## Stage 1: VAT

Receipts, credit notes, supplier credits and expenses carry VAT. Fix mixed-rate invoices, line discounts and edits.
Test: ledger balances for each document, credit note clears its invoice, VAT report nets correctly.

## Stage 2: Tax identity

TIN and VRN on customers, suppliers and the company. TRA receipt number and verification code on invoices and receipts. Printed on PDFs.
Test: format checks, saved values, printed values.

## Stage 3: Mark as paid, WhatsApp, larger amounts

The main way to record a payment: amount, account, how it was paid, payment ID and a proof file.
WhatsApp only opens with the message filled in. The user presses send, so there is no API and no charge.
No SMS: clients use WhatsApp and email. Amounts go up to 15 digits.
Test: payment with proof, file links, TSh 50 billion invoice, browser journey.

## Stage 3b: Online payments (optional)

Not promoted to clients. Stays hidden until a provider is set up in Preferences, Payment Methods.

| Gateway | Covers |
| --- | --- |
| AzamPay | M-Pesa, Mixx by Yas (Tigo Pesa), Airtel Money, HaloPesa, AzamPesa |
| ClickPesa | M-Pesa, Mixx by Yas, Airtel Money, HaloPesa |
| Selcom | Mobile wallets, cards through hosted checkout |
| Stripe | Already present, for clients with a foreign account |

Encrypted keys per client, a phone prompt from the invoice and public payment page, automatic payment recording.
Test: a fake gateway covering success, failure, wrong amount, forged callback and duplicate callback. Then each gateway's sandbox once keys exist.

## Stage 4: Withholding tax

Withholding VAT (3% goods, 6% services) and income tax (5% services, 10% rent, 2% goods to government) on money received and bills paid. Certificate number and report.
Test: invoice settles in full, ledger balances, report totals.

## Stage 5: Swahili

One-tap English and Swahili switch on all screens and reports. Customer documents stay in English.
Test: no missing phrases, placeholders intact, switch works in a browser.

## Stage 6: Offline desktop app

Starts once stages 1 to 5 work. Installable app that keeps working without internet and syncs when back online.
Main risk: two people changing the same record offline. The server stays the source of truth, documents are queued and numbers are assigned on sync.
Test: create invoices offline, reconnect, no duplicates or lost records.

## Stage 7: Payroll

PAYE, NSSF, SDL, WCF, payslips and journal.
Test: PAYE at each band edge, balanced journal.

## Stage 8: Counter sales

A simple quick-sale screen. Lowest priority because these clients mostly invoice.
