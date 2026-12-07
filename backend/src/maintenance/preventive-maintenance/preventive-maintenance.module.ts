import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipment } from '../equipment/entities/equipment.entity';
import { PreventiveMaintenance } from './entities/preventive-maintenance.entity';
import { PreventiveMaintenanceItem } from './entities/preventive-maintenance-item.entity';
import { PreventiveMaintenanceController } from './preventive-maintenance.controller';
import { PreventiveMaintenanceService } from './preventive-maintenance.service';

@Module({
  imports: [TypeOrmModule.forFeature([PreventiveMaintenance, PreventiveMaintenanceItem, Equipment])],
  controllers: [PreventiveMaintenanceController],
  providers: [PreventiveMaintenanceService],
  exports: [PreventiveMaintenanceService],
})
export class PreventiveMaintenanceModule {}
