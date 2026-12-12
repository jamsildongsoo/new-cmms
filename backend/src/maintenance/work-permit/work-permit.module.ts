import { WorkPermitRequestModule } from '../work-permit-request/work-permit-request.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WorkPermit } from './entities/work-permit.entity';
import { WorkPermitController } from './work-permit.controller';
import { WorkPermitService } from './work-permit.service';
import { WorkPermitTemplate } from './entities/work-permit-template.entity';
import { WorkPermitTemplateController } from './work-permit-template.controller';
import { WorkPermitTemplateService } from './work-permit-template.service';
import { DocumentPolicyModule } from '../../common/policy/document-policy.module';

@Module({
  imports: [
    WorkPermitRequestModule,
    DocumentPolicyModule,
    TypeOrmModule.forFeature([WorkPermit, WorkPermitTemplate]),
  ],
  controllers: [WorkPermitController, WorkPermitTemplateController],
  providers: [WorkPermitService, WorkPermitTemplateService],
  exports: [WorkPermitService],
})
export class WorkPermitModule {}
