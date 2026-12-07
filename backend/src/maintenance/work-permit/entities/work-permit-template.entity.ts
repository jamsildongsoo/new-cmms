import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AuditEntity } from '../../../common/entities/audit.entity';

@Entity('work_permit_template')
export class WorkPermitTemplate extends AuditEntity {
  @PrimaryColumn({ type: 'varchar', length: 30 })
  companyId: string;

  @PrimaryColumn({ type: 'varchar', length: 30 })
  permitType: string;

  @Column({ type: 'jsonb' })
  templateJson: Record<string, unknown>;
}
