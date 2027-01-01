import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { ReportsAction } from '@/modules/FinancialStatements/types/Report.types';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import {
  WithholdingTaxReportDto,
  WithholdingTaxReportQueryDto,
} from './dtos/WithholdingTaxReport.dto';
import { WithholdingTaxReportService } from './WithholdingTaxReport.service';

@Controller('reports/withholding-tax')
@ApiTags('Reports')
@ApiCommonHeaders()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class WithholdingTaxController {
  constructor(private readonly reportService: WithholdingTaxReportService) {}

  @Get()
  @RequirePermission(
    ReportsAction.READ_SALES_TAX_LIABILITY_SUMMARY,
    AbilitySubject.Report,
  )
  @ApiOperation({ summary: 'Lists the tax withheld from payments.' })
  @ApiResponse({ status: 200, type: WithholdingTaxReportDto })
  getReport(@Query() query: WithholdingTaxReportQueryDto) {
    return this.reportService.getReport(query);
  }
}
