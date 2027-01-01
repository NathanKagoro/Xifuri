import { Knex } from 'knex';

/**
 * The part of a line that the discount of the whole document takes off, from 0
 * to 1. Documents that exist keep 0, so their VAT and books do not change.
 */
export const up = (knex: Knex): Promise<void> =>
  knex.schema.alterTable('items_entries', (table) => {
    table.decimal('document_discount_share', 18, 15).notNullable().defaultTo(0);
  });

export const down = (knex: Knex): Promise<void> =>
  knex.schema.alterTable('items_entries', (table) => {
    table.dropColumn('document_discount_share');
  });
