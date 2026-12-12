import { Column, Entity, PrimaryColumn } from 'typeorm';
import { DocumentStatus } from '../../../common/constants/document-status';
import { AuditEntity } from '../../../common/entities/audit.entity';

@Entity('work_order')
export class WorkOrder extends AuditEntity {
  @PrimaryColumn({ type: 'varchar', length: 30 })
  companyId: string;

  @PrimaryColumn({ type: 'varchar', length: 50 })
  workOrderId: string;

  @Column({ type: 'varchar', length: 50 })
  documentNo: string;

  @Column({ type: 'varchar', length: 200 })
  workOrderName: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  refModule: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  refId: string | null;

  // 작성 당시 소속을 보존한다. 사용자나 설비의 소속 변경을 소급하지 않는다.
  @Column({ type: 'varchar', length: 30 })
  siteId: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  deptId: string | null;

  @Column({ type: 'varchar', length: 50 })
  equipmentId: string;

  @Column({ type: 'char', length: 8 })
  workDate: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  typeCode: string | null;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  plannerId: string | null;

  @Column({ type: 'char', length: 1, default: DocumentStatus.DRAFT })
  status: DocumentStatus;

  @Column({ type: 'integer', default: 0 })
  cost: number;

  @Column({ type: 'integer', default: 0 })
  labor: number;

  // 원본이 첨부 그룹을 소유하고 연계 결재는 같은 ID를 조회만 한다.
  @Column({ type: 'varchar', length: 50, nullable: true })
  attachmentId: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ type: 'char', length: 1, default: 'N' })
  deleteYn: string;
}
