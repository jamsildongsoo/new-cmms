import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AuditEntity } from '../../../common/entities/audit.entity';

@Entity('work_order_result')
export class WorkOrderResult extends AuditEntity {
  @PrimaryColumn({ type: 'varchar', length: 30 })
  companyId: string;

  @PrimaryColumn({ type: 'varchar', length: 50 })
  workOrderId: string;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  attachmentId: string | null;

  @Column({ type: 'integer', default: 0 })
  cost: number;

  @Column({ type: 'integer', default: 0 })
  labor: number;

  @Column({ type: 'boolean', default: false })
  closeYn: boolean;
}
