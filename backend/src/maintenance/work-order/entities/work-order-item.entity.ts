import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('work_order_item')
export class WorkOrderItem {
  @PrimaryColumn({ type: 'varchar', length: 30 }) companyId: string;
  @PrimaryColumn({ type: 'varchar', length: 50 }) workOrderId: string;
  @PrimaryColumn({ type: 'varchar', length: 50 }) itemId: string;
  @Column({ type: 'integer' }) sequence: number;
  @Column({ type: 'varchar', length: 200 }) item: string;
  @Column({ type: 'text', default: '' }) workMethod: string;
  @Column({ type: 'integer', default: 0 }) cost: number;
  @Column({ type: 'integer', default: 0 }) labor: number;
}
