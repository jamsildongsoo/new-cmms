import { Body, Get, Put, Controller, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { RequirePermission } from '../../auth/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/guards/permissions.guard';
import type { UserContext } from '../../auth/types/user-context.type';
import { ModuleCode } from '../../common/constants/modules';
import { PermissionAction } from '../../common/constants/permissions';
import { SaveWorkPermitTemplateDto } from './dto/work-permit-template.dto';
import { WorkPermitTemplateService } from './work-permit-template.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('work-permit-templates')
export class WorkPermitTemplateController {
  constructor(private readonly service: WorkPermitTemplateService) {}

  @RequirePermission(ModuleCode.PERMIT, PermissionAction.READ)
  @Get()
  findAll(@CurrentUser() user: UserContext) {
    return this.service.findAll(user);
  }

  @RequirePermission(ModuleCode.PERMIT, PermissionAction.UPDATE)
  @Put()
  save(
    @CurrentUser() user: UserContext,
    @Body() dto: SaveWorkPermitTemplateDto,
  ) {
    return this.service.save(user, dto);
  }
}
