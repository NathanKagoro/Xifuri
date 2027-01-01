import { Knex } from 'knex';

/**
 * Amounts in shillings need more digits than amounts in dollars. Every money
 * column gets 15 digits before the decimal point (it was 6 to 10).
 * Tax percentages, hours and `decimal(13,9)` exchange rates stay as they are.
 */
const KEEP = [
  'tax_rate',
  'tax_rates.rate',
  'tax_rate_transactions.rate',
  'estimate_hours',
  'actual_hours',
  'invoiced_hours',
];

const quote = (name: string) => `\`${name.replace(/`/g, '``')}\``;

export const up = async (knex: Knex): Promise<void> => {
  const [columns] = await knex.raw(`
    SELECT table_name AS tableName, column_name AS columnName,
           column_type AS columnType, is_nullable AS isNullable,
           column_default AS defaultValue, numeric_scale AS scale
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND data_type = 'decimal'
      AND numeric_precision - numeric_scale < 15
      AND NOT (numeric_precision = 13 AND numeric_scale = 9)
  `);
  const byTable = new Map<string, string[]>();

  for (const column of columns) {
    const table = column.tableName.toLowerCase();
    const name = column.columnName.toLowerCase();

    if (KEEP.includes(name) || KEEP.includes(`${table}.${name}`)) continue;

    // The rate of a currency needs its decimals more than its digits.
    const scale =
      table === 'exchange_rates' ? 9 : Math.max(3, Number(column.scale));
    const unsigned = /unsigned/i.test(column.columnType) ? ' UNSIGNED' : '';
    const isNullable = column.isNullable === 'YES';
    const hasDefault =
      column.defaultValue !== null && column.defaultValue !== 'NULL';
    const defaultClause = hasDefault
      ? ` DEFAULT ${Number(String(column.defaultValue).replace(/'/g, ''))}`
      : isNullable
        ? ' DEFAULT NULL'
        : '';

    byTable.set(column.tableName, [
      ...(byTable.get(column.tableName) ?? []),
      `MODIFY ${quote(column.columnName)} DECIMAL(${15 + scale},${scale})${unsigned}` +
        ` ${isNullable ? 'NULL' : 'NOT NULL'}${defaultClause}`,
    ]);
  }
  for (const [table, changes] of byTable) {
    await knex.raw(`ALTER TABLE ${quote(table)} ${changes.join(', ')}`);
  }
};

/**
 * Narrowing the columns again could cut off real amounts, so the wider
 * columns are kept.
 */
export const down = async (): Promise<void> => {};
