import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import {
  CreatePayrollRunDto,
  EditPayrollRunDto,
  EmployeeDto,
  PayAmountsDto,
  PayrollPaymentDto,
  PayrollRatesDto,
} from './dtos/Payroll.dto';
import { EmployeesService } from './Employees.service';
import { PayrollAction } from './Payroll.types';
import { PayrollRunsService } from './PayrollRuns.service';
import { PayslipsPdf } from './PayslipsPdf.service';

const CanView = () =>
  RequirePermission(PayrollAction.View, AbilitySubject.Payroll);
const CanEdit = () =>
  RequirePermission(PayrollAction.Edit, AbilitySubject.Payroll);

@Controller('payroll')
@ApiTags('Payroll')
@ApiCommonHeaders()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class PayrollController {
  constructor(
    private readonly employees: EmployeesService,
    private readonly runs: PayrollRunsService,
    private readonly payslipsPdf: PayslipsPdf,
  ) {}

  @Get('employees')
  @CanView()
  @ApiOperation({ summary: 'Lists the employees.' })
  getEmployees() {
    return this.employees.getEmployees();
  }

  @Post('employees')
  @CanEdit()
  @ApiOperation({ summary: 'Adds an employee.' })
  createEmployee(@Body() dto: EmployeeDto) {
    return this.employees.createEmployee(dto);
  }

  @Put('employees/:id')
  @CanEdit()
  @ApiOperation({ summary: 'Edits an employee, for the next payrolls.' })
  editEmployee(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EmployeeDto,
  ) {
    return this.employees.editEmployee(id, dto);
  }

  @Delete('employees/:id')
  @CanEdit()
  @ApiOperation({ summary: 'Deletes an employee who was never paid.' })
  deleteEmployee(@Param('id', ParseIntPipe) id: number) {
    return this.employees.deleteEmployee(id);
  }

  @Get('rates')
  @CanView()
  @ApiOperation({ summary: 'Lists the tax and contribution rates.' })
  getRates() {
    return this.runs.getAllRates();
  }

  @Put('rates')
  @CanEdit()
  @ApiOperation({ summary: 'Saves the rates from a month on.' })
  saveRates(@Body() dto: PayrollRatesDto) {
    return this.runs.saveRates(dto);
  }

  @Delete('rates/:id')
  @CanEdit()
  @ApiOperation({ summary: 'Deletes rates that the office added.' })
  deleteRates(@Param('id', ParseIntPipe) id: number) {
    return this.runs.deleteRates(id);
  }

  @Get('runs')
  @CanView()
  @ApiOperation({ summary: 'Lists the monthly payrolls.' })
  getRuns() {
    return this.runs.getRuns();
  }

  @Post('runs')
  @CanEdit()
  @ApiOperation({ summary: 'Starts the payroll of a month.' })
  createRun(@Body() { month }: CreatePayrollRunDto) {
    return this.runs.createRun(month);
  }

  @Get('runs/:id')
  @CanView()
  @ApiOperation({ summary: 'Retrieves a payroll with its payslips.' })
  getRun(@Param('id', ParseIntPipe) id: number) {
    return this.runs.getRun(id);
  }

  @Put('runs/:id')
  @CanEdit()
  @ApiOperation({ summary: 'Sets whether the SDL is paid.' })
  editRun(
    @Param('id', ParseIntPipe) id: number,
    @Body() { sdlMode }: EditPayrollRunDto,
  ) {
    return this.runs.setSdlMode(id, sdlMode);
  }

  @Delete('runs/:id')
  @CanEdit()
  @ApiOperation({ summary: 'Deletes a draft payroll.' })
  deleteRun(@Param('id', ParseIntPipe) id: number) {
    return this.runs.deleteRun(id);
  }

  @Post('runs/:id/approve')
  @CanEdit()
  @ApiOperation({ summary: 'Writes the payroll in the books.' })
  approveRun(@Param('id', ParseIntPipe) id: number) {
    return this.runs.approveRun(id);
  }

  @Post('runs/:id/reopen')
  @CanEdit()
  @ApiOperation({ summary: 'Takes the payroll out of the books again.' })
  reopenRun(@Param('id', ParseIntPipe) id: number) {
    return this.runs.reopenRun(id);
  }

  @Post('runs/:id/payments')
  @CanEdit()
  @ApiOperation({ summary: 'Marks one of the amounts as paid.' })
  addPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayrollPaymentDto,
  ) {
    return this.runs.addPayment(id, dto);
  }

  @Delete('runs/:id/payments/:paymentId')
  @CanEdit()
  @ApiOperation({ summary: 'Removes a payment.' })
  deletePayment(
    @Param('id', ParseIntPipe) id: number,
    @Param('paymentId', ParseIntPipe) paymentId: number,
  ) {
    return this.runs.deletePayment(id, paymentId);
  }

  @Get('runs/:id/payslips.pdf')
  @CanView()
  @ApiOperation({ summary: 'Prints all the payslips of a payroll.' })
  async printPayslips(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    this.sendPdf(res, await this.payslipsPdf.getPdf(id));
  }

  @Put('runs/:id/payslips/:payslipId')
  @CanEdit()
  @ApiOperation({ summary: 'Changes a payslip of a draft payroll.' })
  editPayslip(
    @Param('id', ParseIntPipe) id: number,
    @Param('payslipId', ParseIntPipe) payslipId: number,
    @Body() dto: PayAmountsDto,
  ) {
    return this.runs.editPayslip(id, payslipId, dto);
  }

  @Delete('runs/:id/payslips/:payslipId')
  @CanEdit()
  @ApiOperation({ summary: 'Leaves an employee out of a draft payroll.' })
  deletePayslip(
    @Param('id', ParseIntPipe) id: number,
    @Param('payslipId', ParseIntPipe) payslipId: number,
  ) {
    return this.runs.deletePayslip(id, payslipId);
  }

  @Get('runs/:id/payslips/:payslipId/pdf')
  @CanView()
  @ApiOperation({ summary: 'Prints a payslip.' })
  async printPayslip(
    @Param('id', ParseIntPipe) id: number,
    @Param('payslipId', ParseIntPipe) payslipId: number,
    @Res() res: Response,
  ) {
    this.sendPdf(res, await this.payslipsPdf.getPdf(id, payslipId));
  }

  private sendPdf(res: Response, content: Buffer) {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Length': content.length,
    });
    res.send(content);
  }
}
