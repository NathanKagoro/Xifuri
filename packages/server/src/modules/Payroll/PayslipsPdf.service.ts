import { Injectable } from '@nestjs/common';
import { escape } from 'lodash';
import * as moment from 'moment';
import { I18nService } from 'nestjs-i18n';
import { ChromiumlyTenancy } from '@/modules/ChromiumlyTenancy/ChromiumlyTenancy.service';
import { ServiceError } from '@/modules/Items/ServiceError';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { Payslip } from './models/Payslip.model';
import { PayrollRunsService } from './PayrollRuns.service';

const STYLE = `
  body { font: 12px "Open Sans", Arial, sans-serif; color: #1c1c2b; margin: 0; }
  .slip { padding: 44px 52px; page-break-after: always; }
  .slip:last-child { page-break-after: auto; }
  header { display: flex; justify-content: space-between; padding-bottom: 14px;
    border-bottom: 2px solid #282362; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #282362; }
  header div:last-child { text-align: right; }
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 30px; margin: 18px 0; }
  dl div { display: flex; justify-content: space-between; }
  dt { color: #666; } dd { margin: 0; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  th { text-align: left; border-bottom: 1px solid #bbb; padding: 7px 0; }
  td { padding: 6px 0; border-bottom: 1px solid #eee; }
  td:last-child, th:last-child { text-align: right; }
  .total td { font-weight: 700; border-bottom: 0; }
  .net { display: flex; justify-content: space-between; font-size: 17px;
    font-weight: 700; background: #f2f1f8; color: #282362; padding: 12px 14px;
    margin-bottom: 22px; }
  .draft { color: #9c2f23; font-weight: 700; }
`;

/** Prints payslips, with what the labour rules of Tanzania ask to show. */
@Injectable()
export class PayslipsPdf {
  constructor(
    private readonly runs: PayrollRunsService,
    private readonly chromiumly: ChromiumlyTenancy,
    private readonly tenancyContext: TenancyContext,
    private readonly i18n: I18nService,
  ) {}

  /** One payslip, or all of them with each on a page of its own. */
  public async getPdf(runId: number, payslipId?: number): Promise<Buffer> {
    return this.chromiumly.convertHtmlContent(
      await this.getHtml(runId, payslipId),
    );
  }

  public async getHtml(runId: number, payslipId?: number): Promise<string> {
    const run = await this.runs.getRun(runId);
    const payslips = (await this.runs.getPayslips(runId)).filter(
      ({ id }) => !payslipId || id === payslipId,
    );
    if (payslips.length === 0) throw new ServiceError('PAYSLIP_NOT_FOUND');

    const company = await this.tenancyContext.getTenantMetadata();
    const paid = run.payments.find(({ kind }) => kind === 'salaries')?.paid;
    const month = moment(`${run.month}-01`);

    const slips = payslips.map((payslip) =>
      this.renderPayslip(payslip, {
        company: company.name,
        companyTaxNumber: company.taxNumber,
        currency: company.baseCurrency,
        month: `${this.i18n.t(`payroll.months.${month.month() + 1}`)} ${month.year()}`,
        paidOn: paid?.date,
        isDraft: run.status === 'draft',
      }),
    );
    return `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body>${slips.join('')}</body></html>`;
  }

  private renderPayslip(
    payslip: Payslip,
    meta: {
      company: string;
      companyTaxNumber?: string;
      currency: string;
      month: string;
      paidOn?: string;
      isDraft: boolean;
    },
  ): string {
    const t = (key: string) => escape(this.i18n.t(`payroll.${key}`));
    const money = (amount: number | string) =>
      Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 });

    const row = (label: string, amount: number | string, isTotal = false) =>
      `<tr${isTotal ? ' class="total"' : ''}><td>${label}</td><td>${money(amount)}</td></tr>`;
    const optional = (label: string, amount: number | string) =>
      Number(amount) > 0 ? row(label, amount) : '';
    const detail = (label: string, value?: string | null) =>
      value ? `<div><dt>${t(label)}</dt><dd>${escape(value)}</dd></div>` : '';

    const { employee } = payslip;
    const deducted = Number(payslip.gross) - Number(payslip.net);

    return `<section class="slip">
      <header>
        <div><h1>${escape(meta.company)}</h1>${meta.companyTaxNumber ? `TIN ${escape(meta.companyTaxNumber)}` : ''}</div>
        <div><h1>${t('payslip')}</h1>${escape(meta.month)}${meta.isDraft ? `<div class="draft">${t('draft')}</div>` : ''}</div>
      </header>
      <dl>
        ${detail('employee', employee.fullName)}
        ${detail('employee_no', employee.employeeNo)}
        ${detail('job_title', employee.jobTitle)}
        ${detail('tin', employee.taxNumber)}
        ${detail('nssf_number', employee.nssfNumber)}
        ${detail('bank', [employee.bankName, employee.bankAccount].filter(Boolean).join(' '))}
        ${detail('payment_date', meta.paidOn)}
        ${detail('currency', meta.currency)}
      </dl>
      <table>
        <tr><th>${t('earnings')}</th><th></th></tr>
        ${row(t('basic_salary'), payslip.basicSalary)}
        ${payslip.allowances.map(({ name, amount }) => row(escape(name), amount)).join('')}
        ${row(t('gross'), payslip.gross, true)}
      </table>
      <table>
        <tr><th>${t('deductions')}</th><th></th></tr>
        ${optional(t('nssf_employee'), payslip.nssfEmployee)}
        ${row(t('paye'), payslip.paye)}
        ${optional(t('student_loan'), payslip.studentLoan)}
        ${payslip.deductions.map(({ name, amount }) => row(escape(name), amount)).join('')}
        ${row(t('total_deductions'), deducted, true)}
      </table>
      <div class="net"><span>${t('net')}</span><span>${escape(meta.currency)} ${money(payslip.net)}</span></div>
      <table>
        <tr><th>${t('employer_pays')}</th><th></th></tr>
        ${optional(t('nssf_employer'), payslip.nssfEmployer)}
        ${optional(t('sdl'), payslip.sdl)}
        ${row(t('wcf'), payslip.wcf)}
        ${row(t('taxable'), payslip.taxable)}
      </table>
    </section>`;
  }
}
