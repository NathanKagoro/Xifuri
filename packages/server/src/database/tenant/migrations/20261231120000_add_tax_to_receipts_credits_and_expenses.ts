import type { Knex } from 'knex';

const DOCUMENT_TABLES = ['sales_receipts', 'credit_notes', 'vendor_credits'];

/** Adds the tax columns to receipts, credit notes, vendor credits and expenses. */
export async function up(knex: Knex): Promise<void> {
  for (const tableName of DOCUMENT_TABLES) {
    await knex.schema.alterTable(tableName, (table) => {
      table.boolean('is_inclusive_tax').notNullable().defaultTo(false);
      table.decimal('tax_amount_withheld', 18, 3).notNullable().defaultTo(0);
    });
  }
  await knex.schema.alterTable('expense_transaction_categories', (table) => {
    table
      .integer('tax_rate_id')
      .unsigned()
      .references('id')
      .inTable('tax_rates');
    table.decimal('tax_rate', 8, 2);
  });
}

/** Removes the tax columns. */
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('expense_transaction_categories', (table) => {
    table.dropForeign(['tax_rate_id']);
    table.dropColumns('tax_rate_id', 'tax_rate');
  });
  for (const tableName of DOCUMENT_TABLES) {
    await knex.schema.alterTable(tableName, (table) => {
      table.dropColumns('is_inclusive_tax', 'tax_amount_withheld');
    });
  }
}
