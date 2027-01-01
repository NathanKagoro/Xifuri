import type { Knex } from 'knex';

/** Creates the Tanzanian payment gateways accounts and their payments. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('payment_gateway_accounts', (table) => {
    table.increments('id');
    table.string('gateway', 30).notNullable().unique();
    table.boolean('enabled').notNullable().defaultTo(false);
    table.boolean('sandbox').notNullable().defaultTo(true);
    table.text('credentials').notNullable();
    table.string('callback_token', 64).notNullable();
    table.integer('deposit_account_id').unsigned();
    table.timestamps();
  });
  await knex.schema.createTable('gateway_payments', (table) => {
    table.increments('id');
    table.string('reference', 20).notNullable().unique();
    table.string('gateway', 30).notNullable();
    table.string('network', 30);
    table.string('phone', 15).notNullable();
    table.integer('sale_invoice_id').unsigned().notNullable().index();
    table.decimal('amount', 18, 3).notNullable();
    table.string('currency_code', 3).notNullable();
    table.string('status', 20).notNullable().index();
    table.string('transaction_id');
    table.string('message');
    table.integer('payment_receive_id').unsigned();
    table.timestamps();
  });
}

/** Drops the payment gateways tables. */
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('gateway_payments');
  await knex.schema.dropTable('payment_gateway_accounts');
}
