import { Inject, Injectable } from '@nestjs/common';
import * as moment from 'moment';
import { ServiceError } from '@/modules/Items/ServiceError';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { EmployeeDto } from './dtos/Payroll.dto';
import { Employee } from './models/Employee.model';
import { Payslip } from './models/Payslip.model';
import { PayrollAccounts } from './PayrollAccounts.service';

export const toDay = (date: Date | string): string =>
  moment(date).format('YYYY-MM-DD');

@Injectable()
export class EmployeesService {
  constructor(
    private readonly accounts: PayrollAccounts,

    @Inject(Employee.name)
    private readonly employeeModel: TenantModelProxy<typeof Employee>,

    @Inject(Payslip.name)
    private readonly payslipModel: TenantModelProxy<typeof Payslip>,
  ) {}

  public async getEmployees() {
    const employees = await this.employeeModel().query().orderBy('fullName');
    return employees.map(this.toResponse);
  }

  public async createEmployee(dto: EmployeeDto) {
    const values = await this.toModel(dto);
    return this.toResponse(
      await this.employeeModel().query().insertAndFetch(values),
    );
  }

  /** Changes the next payrolls. The ones that exist keep what they have. */
  public async editEmployee(id: number, dto: EmployeeDto) {
    const values = await this.toModel(dto);
    const employee = await this.employeeModel()
      .query()
      .findById(id)
      .throwIfNotFound();

    return this.toResponse(
      await employee.$query().patchAndFetch(values as Partial<Employee>),
    );
  }

  /** Someone who was paid stays in the books, with an end date instead. */
  public async deleteEmployee(id: number) {
    const payslip = await this.payslipModel()
      .query()
      .findOne({ employeeId: id });
    if (payslip) throw new ServiceError('EMPLOYEE_HAS_PAYSLIPS');

    await this.employeeModel().query().deleteById(id).throwIfNotFound();
  }

  private async toModel(dto: EmployeeDto): Promise<Partial<Employee>> {
    if (dto.endDate && toDay(dto.endDate) < toDay(dto.startDate)) {
      throw new ServiceError('EMPLOYEE_ENDS_BEFORE_START');
    }
    await this.accounts.validateDeductionAccounts(dto.deductions);

    const text = (value?: string) => value?.trim() || null;
    return {
      ...dto,
      fullName: dto.fullName.trim(),
      employeeNo: text(dto.employeeNo),
      jobTitle: text(dto.jobTitle),
      taxNumber: text(dto.taxNumber),
      nssfNumber: text(dto.nssfNumber),
      email: text(dto.email),
      phone: text(dto.phone),
      bankName: text(dto.bankName),
      bankAccount: text(dto.bankAccount),
      startDate: toDay(dto.startDate),
      endDate: dto.endDate ? toDay(dto.endDate) : null,
    };
  }

  private toResponse = (employee: Employee) => ({
    ...employee.toJSON(),
    basicSalary: Number(employee.basicSalary),
    paysNssf: !!employee.paysNssf,
    hasStudentLoan: !!employee.hasStudentLoan,
    startDate: toDay(employee.startDate),
    endDate: employee.endDate ? toDay(employee.endDate) : null,
  });
}
