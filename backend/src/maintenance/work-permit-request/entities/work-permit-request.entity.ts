import { Column, Entity, PrimaryColumn } from 'typeorm';
import { DocumentStatus } from '../../../common/constants/document-status';
import { AuditEntity } from '../../../common/entities/audit.entity';
import { PermitDataDto } from '../../work-permit/dto/permit-data.dto';
@Entity('work_permit_request')
export class WorkPermitRequest extends AuditEntity {
  @PrimaryColumn({ type: 'varchar', length: 30 }) companyId: string;
  @PrimaryColumn({ type: 'varchar', length: 50 }) workPermitRequestId: string;
  @Column({ type: 'varchar', length: 50 }) documentNo: string;
  @Column({ type: 'jsonb' }) data: PermitDataDto;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  formData: Record<string, unknown>;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  formTemplate: Record<string, unknown>;
  @Column({ type: 'varchar', length: 50, nullable: true }) attachmentId:
    string | null;
  @Column({ type: 'varchar', length: 30 }) siteId: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) deptId:
    string | null;
  @Column({ type: 'char', length: 1, default: DocumentStatus.DRAFT }) status: DocumentStatus;
  @Column({ type: 'char', length: 1, default: 'N' }) deleteYn: string;
}
