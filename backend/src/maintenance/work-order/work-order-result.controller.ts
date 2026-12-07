import { Body, Get, Param, Put, UseGuards, Controller } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { RequirePermission } from '../../auth/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/guards/permissions.guard';
import type { UserContext } from '../../auth/types/user-context.type';
import { ModuleCode } from '../../common/constants/modules';
import { PermissionAction } from '../../common/constants/permissions';
import { UpdateWorkOrderResultDto } from './dto/update-work-order-result.dto';
import { WorkOrderResultService } from './work-order-result.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('work-order')
export class WorkOrderResultController {
  constructor(private readonly service: WorkOrderResultService) {}

  @RequirePermission(ModuleCode.WRKORD, PermissionAction.READ)
  @Get(':workOrderId/result')
  findOne(@CurrentUser() user: UserContext, @Param('workOrderId') workOrderId: string) {
    return this.service.findOne(user, workOrderId);
  }

  @RequirePermission(ModuleCode.WRKORD, PermissionAction.UPDATE)
  @Put(':workOrderId/result')
  save(
    @CurrentUser() user: UserContext,
    @Param('workOrderId') workOrderId: string,
    @Body() dto: UpdateWorkOrderResultDto,
  ) {
    return this.service.save(user, workOrderId, dto);
  }
}
