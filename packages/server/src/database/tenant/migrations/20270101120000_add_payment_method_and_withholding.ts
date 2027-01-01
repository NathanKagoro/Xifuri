import { Knex } from 'knex';

const TABLES = ['payment_receives', 'bills_payments'];

export const up = async (knex: Knex): Promise<void> => {
  // The payments made already have a payment method column.
  await knex.schema.alterTable('payment_receives', (table) => {
    table.string('payment_method').nullable();
  });
  for (const name of TABLES) {
    await knex.schema.alterTable(name, (table) => {
      table.decimal('withholding_tax_amount', 18, 3).notNullable().defaultTo(0);
      table.decimal('withholding_vat_amount', 18, 3).notNullable().defaultTo(0);
      table.string('withholding_certificate_no').nullable();
    });
  }
};

export const down = async (knex: Knex): Promise<void> => {
  for (const name of TABLES) {
    await knex.schema.alterTable(name, (table) => {
      table.dropColumn('withholding_tax_amount');
      table.dropColumn('withholding_vat_amount');
      table.dropColumn('withholding_certificate_no');
    });
  }
  await knex.schema.alterTable('payment_receives', (table) => {
    table.dropColumn('payment_method');
  });
};
