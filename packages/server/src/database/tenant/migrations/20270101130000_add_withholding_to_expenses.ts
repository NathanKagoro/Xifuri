import { Knex } from 'knex';

export const up = (knex: Knex): Promise<void> =>
  knex.schema.alterTable('expenses_transactions', (table) => {
    table.decimal('withholding_tax_amount', 18, 3).notNullable().defaultTo(0);
    table.decimal('withholding_vat_amount', 18, 3).notNullable().defaultTo(0);
    table.string('withholding_certificate_no').nullable();
    // Expenses have no supplier, so the one the tax was withheld from is typed.
    table.string('withholding_payee_name').nullable();
    table.string('withholding_payee_tax_number').nullable();
  });

export const down = (knex: Knex): Promise<void> =>
  knex.schema.alterTable('expenses_transactions', (table) => {
    table.dropColumn('withholding_tax_amount');
    table.dropColumn('withholding_vat_amount');
    table.dropColumn('withholding_certificate_no');
    table.dropColumn('withholding_payee_name');
    table.dropColumn('withholding_payee_tax_number');
  });
