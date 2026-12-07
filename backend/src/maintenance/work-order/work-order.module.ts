import { WorkRequestModule } from '../work-order-request/work-order-request.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipment } from '../equipment/entities/equipment.entity';
import { WorkOrder } from './entities/work-order.entity';
import { WorkOrderItem } from './entities/work-order-item.entity';
import { WorkOrderResult } from './entities/work-order-result.entity';
import { WorkOrderController } from './work-order.controller';
import { WorkOrderService } from './work-order.service';
import { WorkOrderResultController } from './work-order-result.controller';
import { WorkOrderResultService } from './work-order-result.service';

@Module({
  imports: [
    WorkRequestModule,
    TypeOrmModule.forFeature([WorkOrder, WorkOrderItem, WorkOrderResult, Equipment]),
  ],
  controllers: [WorkOrderController, WorkOrderResultController],
  providers: [WorkOrderService, WorkOrderResultService],
  exports: [WorkOrderService],
})
export class WorkOrderModule {}
