import * as moment from 'moment';
import request = require('supertest');
import { app } from './init-app-test';
import {
  authHeaders,
  cancelTransactionsLock,
  expectBalanced,
  expectLegs,
  fetchLegs,
} from './_utils/gl';

describe('Payroll (e2e)', () => {
  const month = '2026-07';
  let bankId: number;
  let advancesId: number;

  const call = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    body?: object,
  ) =>
    request(app.getHttpServer())
      [method](`/payroll/${path}`)
      .set(authHeaders())
      .send(body);

  const succeed = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    if (res.status >= 300) {
      throw new Error(`${args[0]} ${args[1]} ${res.status} ${res.text}`);
    }
    return res.body;
  };

  const fail = async (type: string, ...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.status).toBe(400);
    expect(res.body.errors[0].type).toBe(type);
  };

  /** The stored balances, which the bank page and account lists show. */
  const getBalances = async () => {
    const res = await request(app.getHttpServer())
      .get(`/accounts/${bankId}`)
      .set(authHeaders());
    const list = await request(app.getHttpServer())
      .get('/accounts')
      .set(authHeaders());
    const salaries = (list.body.accounts ?? list.body).find(
      ({ code }) => code === '20030',
    );
    return { bank: res.body.amount, salaries: salaries.amount };
  };

  const employee = (overrides: object = {}) => ({
    fullName: 'Asha Juma',
    employeeNo: 'E-1',
    taxNumber: '123-456-789',
    nssfNumber: 'N-1',
    bankName: 'CRDB',
    bankAccount: '0150000000',
    startDate: '2026-01-01',
    basicSalary: 1800000,
    allowances: [{ name: 'House', amount: 200000 }],
    deductions: [],
    taxType: 'resident',
    paysNssf: true,
    hasStudentLoan: false,
    ...overrides,
  });

  /** Removes what an earlier run of this test left behind. */
  const clean = async () => {
    for (const run of await succeed('get', 'runs')) {
      for (const { paid } of run.payments) {
        if (paid) await succeed('delete', `runs/${run.id}/payments/${paid.id}`);
      }
      if (run.status === 'approved') {
        await succeed('post', `runs/${run.id}/reopen`);
      }
      await succeed('delete', `runs/${run.id}`);
    }
    for (const { id } of await succeed('get', 'employees')) {
      await succeed('delete', `employees/${id}`);
    }
  };

  beforeAll(async () => {
    await cancelTransactionsLock();
    const accounts = (
      await request(app.getHttpServer()).get('/accounts').set(authHeaders())
    ).body;
    const list = accounts.accounts ?? accounts;
    bankId = list.find((account) => account.account_type === 'bank').id;
    advancesId = list.find(
      (account) => account.account_type === 'other-current-asset',
    ).id;
    await clean();
  });
  afterAll(clean);

  it('runs a month from the draft to the payments', async () => {
    const asha = await succeed('post', 'employees', employee());
    await succeed(
      'post',
      'employees',
      employee({
        fullName: 'Juma Ali',
        basicSalary: 1000000,
        allowances: [],
        hasStudentLoan: true,
        deductions: [
          { name: 'Advance', amount: 50000, accountId: advancesId },
          { name: 'Savings group', amount: 20000 },
        ],
      }),
    );
    // Started later, and left earlier.
    await succeed('post', 'employees', employee({ startDate: '2026-08-01' }));
    await succeed('post', 'employees', employee({ endDate: '2026-06-30' }));

    const draft = await succeed('post', 'runs', { month });
    expect(draft.employees).toBe(2);
    expect(draft.pays_sdl).toBe(false);
    expect(draft.totals).toMatchObject({
      gross: 3000000,
      // 368,000 and 20% and 25% bands of 900,000
      paye: 368000 + 103000,
      nssf_employee: 300000,
      nssf_employer: 300000,
      student_loan: 150000,
      other_deductions: 70000,
      sdl: 0,
      wcf: 15000,
      net: 3000000 - 471000 - 300000 - 150000 - 70000,
    });
    await fail('PAYROLL_MONTH_EXISTS', 'post', 'runs', { month });

    // The next month a raise counts, but this draft keeps what it has.
    await succeed(
      'put',
      `employees/${asha.id}`,
      employee({ basicSalary: 9000000 }),
    );
    expect((await succeed('get', `runs/${draft.id}`)).totals.gross).toBe(
      3000000,
    );

    const withSdl = await succeed('put', `runs/${draft.id}`, {
      sdlMode: 'yes',
    });
    expect(withSdl.totals.sdl).toBe(105000);

    const approved = await succeed('post', `runs/${draft.id}/approve`);
    expect(approved.status).toBe('approved');

    const legs = await fetchLegs('PayrollRun', draft.id);
    expectBalanced(legs);
    expectLegs(
      legs.filter((leg) => leg.accountId !== advancesId),
      [
        { accountCode: '50020', debit: 3000000 },
        { accountCode: '50021', debit: 300000 + 105000 + 15000 },
        { accountCode: '20030', credit: 2009000 },
        { accountCode: '20031', credit: 471000 },
        { accountCode: '20032', credit: 105000 },
        { accountCode: '20033', credit: 600000 },
        { accountCode: '20034', credit: 15000 },
        { accountCode: '20035', credit: 150000 },
        { accountCode: '20036', credit: 20000 },
      ],
    );
    expect(
      legs.find((leg) => leg.accountId === advancesId)?.credit.amount,
    ).toBe(50000);
    expect(moment(legs[0].date).format('YYYY-MM-DD')).toBe('2026-07-31');

    const dueDates = Object.fromEntries(
      approved.payments.map((payment) => [payment.kind, payment.due_date]),
    );
    expect(dueDates).toMatchObject({
      paye: '2026-08-07',
      sdl: '2026-08-07',
      student_loan: '2026-08-15',
      nssf: '2026-08-31',
      wcf: '2026-08-31',
    });

    // Approved payslips can't be changed.
    await fail('PAYROLL_IS_APPROVED', 'put', `runs/${draft.id}`, {
      sdlMode: 'no',
    });
    await fail('EMPLOYEE_HAS_PAYSLIPS', 'delete', `employees/${asha.id}`);

    const payment = {
      kind: 'salaries',
      paymentDate: '2026-07-31',
      paymentAccountId: bankId,
      paymentMethod: 'bank',
      referenceNo: 'FT-1',
    };
    const before = await getBalances();
    const paid = await succeed('post', `runs/${draft.id}/payments`, payment);
    expect(await getBalances()).toEqual({
      bank: before.bank - 2009000,
      salaries: before.salaries - 2009000,
    });
    const salaries = paid.payments.find(({ kind }) => kind === 'salaries');
    expect(salaries.paid.reference_no).toBe('FT-1');

    const paymentLegs = await fetchLegs('PayrollPayment', salaries.paid.id);
    expectBalanced(paymentLegs);
    expect(
      paymentLegs.find((leg) => leg.accountCode === '20030')?.debit.amount,
    ).toBe(2009000);
    expect(
      paymentLegs.find((leg) => leg.accountId === bankId)?.credit.amount,
    ).toBe(2009000);

    await fail(
      'PAYROLL_NOTHING_TO_PAY',
      'post',
      `runs/${draft.id}/payments`,
      payment,
    );
    await fail('PAYROLL_HAS_PAYMENTS', 'post', `runs/${draft.id}/reopen`);

    await succeed('delete', `runs/${draft.id}/payments/${salaries.paid.id}`);
    expect(await fetchLegs('PayrollPayment', salaries.paid.id)).toHaveLength(0);
    expect(await getBalances()).toEqual(before);

    await succeed('post', `runs/${draft.id}/reopen`);
    expect(await fetchLegs('PayrollRun', draft.id)).toHaveLength(0);
    await succeed('delete', `runs/${draft.id}`);
  });

  it('changes one payslip, and leaves someone out', async () => {
    const run = await succeed('post', 'runs', { month: '2026-03' });
    const [first, second] = run.payslips;
    const edited = await succeed('put', `runs/${run.id}/payslips/${first.id}`, {
      basicSalary: 270000,
      allowances: [],
      deductions: [{ name: 'Advance', amount: 300000 }],
    });
    const payslip = edited.payslips.find(({ id }) => id === first.id);
    expect(payslip).toMatchObject({ gross: 270000, paye: 0, net: -57000 });
    await fail('PAYROLL_NET_BELOW_ZERO', 'post', `runs/${run.id}/approve`);

    const fewer = await succeed(
      'delete',
      `runs/${run.id}/payslips/${second.id}`,
    );
    expect(fewer.employees).toBe(run.employees - 1);
  });

  it('pays the SDL by itself from ten employees', async () => {
    for (let index = 0; index < 8; index++) {
      await succeed(
        'post',
        'employees',
        employee({ fullName: `Mfanyakazi ${index}` }),
      );
    }
    const nine = await succeed('post', 'runs', { month: '2026-04' });
    expect(nine.pays_sdl).toBe(nine.employees >= 10);

    await succeed('post', 'employees', employee({ fullName: 'Wa kumi' }));
    const ten = await succeed('post', 'runs', { month: '2026-05' });
    expect(ten.employees).toBe(nine.employees + 1);
    expect(ten.pays_sdl).toBe(true);
    expect(ten.totals.sdl).toBeCloseTo(ten.totals.gross * 0.035, 2);
  });

  it('uses the rates that the office added, from their month on', async () => {
    const [{ rates }] = await succeed('get', 'rates');
    const body = {
      paye: rates.paye,
      secondJob: 30,
      nonResident: 15,
      nssfEmployee: 5,
      nssfEmployer: 15,
      sdl: 3,
      sdlMinimumEmployees: 10,
      wcf: 0.5,
      studentLoan: 15,
    };
    const all = await succeed('put', 'rates', {
      effectiveFrom: '2027-07',
      rates: body,
    });
    const before = await succeed('post', 'runs', { month: '2027-06' });
    const after = await succeed('post', 'runs', { month: '2027-07' });

    expect(before.rates.nssf_employee).toBe(10);
    expect(after.rates.nssf_employee).toBe(5);
    await succeed('delete', `rates/${all[0].id}`);
  });

  it('prints a payslip', async () => {
    const [run] = await succeed('get', 'runs');
    const { payslips } = await succeed('get', `runs/${run.id}`);
    const res = await call(
      'get',
      `runs/${run.id}/payslips/${payslips[0].id}/pdf`,
    );
    // The tests have no PDF service on every computer.
    if (process.env.PDF_BROWSER_PATH) {
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
    }
  });

  it('refuses wrong input', async () => {
    await fail('EMPLOYEE_ENDS_BEFORE_START', 'post', 'employees', {
      ...employee({ endDate: '2025-01-01' }),
    });
    await fail('PAYROLL_MONTH_TOO_OLD', 'post', 'runs', { month: '2020-01' });
    await fail(
      'PAYROLL_DEDUCTION_ACCOUNT_INVALID',
      'post',
      'employees',
      employee({ deductions: [{ name: 'x', amount: 1, accountId: 999999 }] }),
    );
    for (const overrides of [
      { basicSalary: -1 },
      { taxType: 'other' },
      { allowances: [{ name: 'x', amount: -5 }] },
    ]) {
      expect(
        (await call('post', 'employees', employee(overrides))).status,
      ).toBe(400);
    }
    const signedOut = await request(app.getHttpServer()).get('/payroll/runs');
    expect(signedOut.status).toBeGreaterThanOrEqual(400);
  });
});
