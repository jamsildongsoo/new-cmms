import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipment } from '../equipment/entities/equipment.entity';
import { WorkRequest } from './entities/work-order-request.entity';
import { WorkRequestController } from './work-order-request.controller';
import { WorkRequestService } from './work-order-request.service';
@Module({
  imports: [TypeOrmModule.forFeature([WorkRequest, Equipment])],
  controllers: [WorkRequestController],
  providers: [WorkRequestService],
  exports: [WorkRequestService],
})
export class WorkRequestModule {}
