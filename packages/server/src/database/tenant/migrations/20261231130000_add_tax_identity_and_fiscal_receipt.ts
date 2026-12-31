import type { Knex } from 'knex';

const FISCAL_TABLES = ['sales_invoices', 'sales_receipts'];

/** Adds the contacts tax identity and the TRA receipt number of sales. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('contacts', (table) => {
    table.string('tax_number', 30);
    table.string('vat_number', 30);
  });
  for (const tableName of FISCAL_TABLES) {
    await knex.schema.alterTable(tableName, (table) => {
      table.string('fiscal_receipt_no', 60).index();
    });
  }
}

/** Removes the tax identity and the TRA receipt number columns. */
export async function down(knex: Knex): Promise<void> {
  for (const tableName of FISCAL_TABLES) {
    await knex.schema.alterTable(tableName, (table) => {
      table.dropColumn('fiscal_receipt_no');
    });
  }
  await knex.schema.alterTable('contacts', (table) => {
    table.dropColumns('tax_number', 'vat_number');
  });
}
