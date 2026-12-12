import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PurchaseOrder } from './entities/purchase-order.entity';
import { PurchaseOrderItem } from './entities/purchase-order-item.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { PurchaseOrderController } from './purchase-order.controller';
import { PurchaseOrderService } from './purchase-order.service';
import { PurchaseRequestModule } from '../purchase-request/purchase-request.module';
import { DocumentPolicyModule } from '../../common/policy/document-policy.module';
@Module({
  imports: [
    PurchaseRequestModule,
    DocumentPolicyModule,
    TypeOrmModule.forFeature([PurchaseOrder, PurchaseOrderItem, Vendor]),
  ],
  controllers: [PurchaseOrderController],
  providers: [PurchaseOrderService],
  exports: [PurchaseOrderService],
})
export class PurchaseOrderModule {}
