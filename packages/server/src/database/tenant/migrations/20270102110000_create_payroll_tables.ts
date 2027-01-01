import type { Knex } from 'knex';

const amount = (table: Knex.CreateTableBuilder, name: string) =>
  table.decimal(name, 18, 2).notNullable().defaultTo(0);

/** Creates the employees, the monthly payrolls, their payslips and payments. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('employees', (table) => {
    table.increments('id');
    table.string('full_name').notNullable();
    table.string('employee_no', 50);
    table.string('job_title');
    table.string('tax_number', 50);
    table.string('nssf_number', 50);
    table.string('email');
    table.string('phone', 30);
    table.string('bank_name');
    table.string('bank_account', 50);
    table.date('start_date').notNullable();
    table.date('end_date');
    amount(table, 'basic_salary');
    table.json('allowances').notNullable();
    table.json('deductions').notNullable();
    table.string('tax_type', 20).notNullable().defaultTo('resident');
    table.boolean('pays_nssf').notNullable().defaultTo(true);
    table.boolean('has_student_loan').notNullable().defaultTo(false);
    table.timestamps();
  });
  await knex.schema.createTable('payroll_rates', (table) => {
    table.increments('id');
    table.date('effective_from').notNullable().unique();
    table.json('rates').notNullable();
    table.timestamps();
  });
  await knex.schema.createTable('payroll_runs', (table) => {
    table.increments('id');
    // The first day of the month. Each month has one payroll.
    table.date('month').notNullable().unique();
    table.string('status', 20).notNullable().defaultTo('draft');
    table.string('sdl_mode', 10).notNullable().defaultTo('auto');
    // The rates that were used, so a later change never alters old payslips.
    table.json('rates').notNullable();
    table.dateTime('approved_at');
    table.integer('user_id').unsigned();
    table.timestamps();
  });
  await knex.schema.createTable('payslips', (table) => {
    table.increments('id');
    table
      .integer('payroll_run_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('payroll_runs')
      .onDelete('CASCADE');
    table
      .integer('employee_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('employees');
    table.unique(['payroll_run_id', 'employee_id']);
    // The employee as they were in this month.
    table.json('employee').notNullable();
    amount(table, 'basic_salary');
    table.json('allowances').notNullable();
    table.json('deductions').notNullable();
    amount(table, 'gross');
    amount(table, 'taxable');
    amount(table, 'paye');
    amount(table, 'nssf_employee');
    amount(table, 'nssf_employer');
    amount(table, 'student_loan');
    amount(table, 'other_deductions');
    amount(table, 'sdl');
    amount(table, 'wcf');
    amount(table, 'net');
    table.timestamps();
  });
  await knex.schema.createTable('payroll_payments', (table) => {
    table.increments('id');
    table
      .integer('payroll_run_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('payroll_runs');
    table.string('kind', 20).notNullable();
    table.unique(['payroll_run_id', 'kind']);
    table.decimal('amount', 18, 2).notNullable();
    table.date('payment_date').notNullable();
    table.integer('payment_account_id').unsigned().notNullable();
    table.string('payment_method', 30);
    table.string('reference_no');
    table.integer('user_id').unsigned();
    table.timestamps();
  });
}

export async function down(knex: Knex): Promise<void> {
  for (const table of [
    'payroll_payments',
    'payslips',
    'payroll_runs',
    'payroll_rates',
    'employees',
  ]) {
    await knex.schema.dropTable(table);
  }
}
