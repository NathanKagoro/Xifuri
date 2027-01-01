import { Module } from '@nestjs/common';
import { AccountsModule } from '@/modules/Accounts/Accounts.module';
import { ChromiumlyTenancyModule } from '@/modules/ChromiumlyTenancy/ChromiumlyTenancy.module';
import { LedgerModule } from '@/modules/Ledger/Ledger.module';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { RegisterTenancyModel } from '@/modules/Tenancy/TenancyModels/Tenancy.module';
import { TransactionsLockingModule } from '@/modules/TransactionsLocking/TransactionsLocking.module';
import { EmployeesService } from './Employees.service';
import { Employee } from './models/Employee.model';
import { PayrollPayment } from './models/PayrollPayment.model';
import { PayrollRate } from './models/PayrollRate.model';
import { PayrollRun } from './models/PayrollRun.model';
import { Payslip } from './models/Payslip.model';
import { PayrollController } from './Payroll.controller';
import { PayrollAccounts } from './PayrollAccounts.service';
import { PayrollLedger } from './PayrollLedger.service';
import { PayrollRunsService } from './PayrollRuns.service';
import { PayslipsPdf } from './PayslipsPdf.service';

const models = [
  RegisterTenancyModel(Employee),
  RegisterTenancyModel(PayrollPayment),
  RegisterTenancyModel(PayrollRate),
  RegisterTenancyModel(PayrollRun),
  RegisterTenancyModel(Payslip),
];

@Module({
  imports: [
    TenancyModule,
    AccountsModule,
    LedgerModule,
    ChromiumlyTenancyModule,
    TransactionsLockingModule,
    ...models,
  ],
  controllers: [PayrollController],
  providers: [
    EmployeesService,
    PayrollAccounts,
    PayrollLedger,
    PayrollRunsService,
    PayslipsPdf,
  ],
})
export class PayrollModule {}
