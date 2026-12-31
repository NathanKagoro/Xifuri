exports.up = function (knex) {
  return knex.schema.table('tenants_metadata', (table) => {
    table.string('vat_number', 30);
  });
};

exports.down = function (knex) {
  return knex.schema.table('tenants_metadata', (table) => {
    table.dropColumn('vat_number');
  });
};
