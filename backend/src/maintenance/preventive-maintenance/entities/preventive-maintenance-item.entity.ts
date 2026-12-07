import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('preventive_maintenance_item')
export class PreventiveMaintenanceItem {
  @PrimaryColumn({ type: 'varchar', length: 30 })
  companyId: string;

  @PrimaryColumn({ type: 'varchar', length: 50 })
  pmId: string;

  // 시스템에서 생성하며 사용자가 입력하지 않는다.
  @PrimaryColumn({ type: 'varchar', length: 50 })
  itemId: string;

  @Column({ type: 'integer' })
  sequence: number;

  @Column({ type: 'varchar', length: 200 })
  inspectionItem: string;

  @Column({ type: 'varchar', length: 500, default: '' })
  standardValue: string;

  @Column({ type: 'numeric', precision: 20, scale: 6, nullable: true })
  measuredValue: string | null;

  @Column({ type: 'varchar', length: 50, default: '' })
  unit: string;
}
