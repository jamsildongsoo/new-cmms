import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { UserContext } from '../auth/types/user-context.type';
import { MODULE_ACTIONS } from '../common/constants/permissions';
import type { ModuleCode } from '../common/constants/modules';
import type { Attachment } from './entities/attachment.entity';

type DocumentConfig = {
  table: string;
  id: string;
  scope?: 'site' | 'department';
  draft?: boolean;
  owner?: boolean;
  permission?: boolean;
};

const DOCUMENTS: Partial<Record<ModuleCode, DocumentConfig>> = {
  BORD: { table: 'board', id: 'boardId', owner: true, permission: false },
  EQUIP: { table: 'equipment', id: 'equipmentId', scope: 'site' },
  PMAINT: {
    table: 'preventive_maintenance',
    id: 'pmId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  WRKREQ: {
    table: 'work_request',
    id: 'workRequestId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  WRKORD: {
    table: 'work_order',
    id: 'workOrderId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  PERREQ: {
    table: 'work_permit_request',
    id: 'workPermitRequestId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  PERMIT: {
    table: 'work_permit',
    id: 'workPermitId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  MATL: { table: 'material', id: 'materialId' },
  PURREQ: {
    table: 'purchase_request',
    id: 'requestId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  PURORD: {
    table: 'purchase_order',
    id: 'orderId',
    scope: 'department',
    draft: true,
    owner: true,
  },
  INVDOC: {
    table: 'inventory_document',
    id: 'inventoryDocumentId',
    scope: 'site',
  },
  APPROV: {
    table: 'approval',
    id: 'approvalId',
    draft: true,
    owner: true,
    permission: false,
  },
};

/** 첨부의 UUID만으로 접근할 수 없도록 원문 권한과 연결 상태를 재검사한다. */
@Injectable()
export class AttachmentAccessService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async assert(
    user: UserContext,
    group: Attachment,
    action: 'read' | 'create' | 'update',
  ): Promise<void> {
    const module = group.refModule as ModuleCode;
    const config = DOCUMENTS[module];
    if (!config)
      throw new ForbiddenException('Attachment module is not supported');
    const write = action !== 'read';

    if (!group.refId) {
      this.requirePermission(user, module, config, 'create');
      if (group.createdBy !== user.userId)
        throw new ForbiddenException(
          'Only the creator can change an unbound attachment',
        );
      return;
    }

    const rows: Record<string, unknown>[] = await this.db.query(
      `SELECT * FROM "${config.table}" WHERE "companyId" = $1 AND "${config.id}" = $2 AND "deleteYn" = 'N'`,
      [user.companyId, group.refId],
    );
    const document = rows[0];
    if (!document) {
      // 수동 키를 입력하는 마스터 화면은 원문 저장 전에도 첨부 그룹을 만든다.
      if (
        write &&
        action === 'create' &&
        (module === 'EQUIP' || module === 'MATL') &&
        group.createdBy === user.userId
      ) {
        this.requirePermission(user, module, config, 'create');
        return;
      }
      throw new NotFoundException('Attachment document not found');
    }
    const approvalReader =
      action === 'read' &&
      config.permission !== false &&
      !user.permissions?.includes(`${module}:read`) &&
      (await this.isLinkedApprovalParticipant(user, module, group.refId));
    if (!approvalReader)
      this.requirePermission(
        user,
        module,
        config,
        action === 'create' ? 'update' : action,
      );
    if (document.attachmentId !== group.attachmentId) {
      // 새 그룹은 원문에 연결되기 전까지만 생성자가 변경할 수 있다.
      if (!(document.attachmentId == null && group.createdBy === user.userId))
        throw new ForbiddenException(
          'Attachment is not linked to this document',
        );
    }
    if (!approvalReader && config.scope === 'site') {
      if (
        user.accessScope !== 'COMPANY_ALL' &&
        (!user.siteId || document.siteId !== user.siteId)
      )
        throw new ForbiddenException('Document site is outside your scope');
    } else if (!approvalReader && config.scope === 'department') {
      if (
        !['COMPANY_ALL', 'OWN_SITE', 'OWN_DEPARTMENT'].includes(
          user.accessScope,
        )
      )
        throw new ForbiddenException('Document access scope is invalid');
      if (
        user.accessScope === 'OWN_SITE' &&
        (!user.siteId || document.siteId !== user.siteId)
      )
        throw new ForbiddenException('Document site is outside your scope');
      if (user.accessScope === 'OWN_DEPARTMENT') {
        if (
          !user.deptId ||
          typeof document.deptId !== 'string' ||
          !(await this.departmentContains(
            user.companyId,
            user.deptId,
            document.deptId,
          ))
        )
          throw new ForbiddenException(
            'Document department is outside your scope',
          );
      }
    }
    if (module === 'APPROV') {
      const participant =
        document.submitterId === user.userId ||
        Boolean(
          (
            await this.db.query(
              'SELECT 1 FROM "approval_step" WHERE "companyId" = $1 AND "approvalId" = $2 AND "userId" = $3 LIMIT 1',
              [user.companyId, group.refId, user.userId],
            )
          ).length,
        );
      if (!participant)
        throw new ForbiddenException('Approval participant is required');
    }
    if (write) {
      if (config.owner && document.createdBy !== user.userId)
        throw new ForbiddenException(
          'Only the owner can change this attachment',
        );
      if (config.draft && document.status !== 'D')
        throw new ForbiddenException('Only draft attachments can be changed');
      if (module === 'INVDOC')
        throw new ForbiddenException(
          'Posted inventory attachments cannot be changed',
        );
    }
  }

  private requirePermission(
    user: UserContext,
    module: ModuleCode,
    config: DocumentConfig,
    action: 'read' | 'create' | 'update',
  ): void {
    if (config.permission === false) return;
    if (
      !(MODULE_ACTIONS[module] as readonly string[]).includes(action) ||
      !user.permissions?.includes(`${module}:${action}`)
    )
      throw new ForbiddenException('Document permission is required');
  }

  private async isLinkedApprovalParticipant(
    user: UserContext,
    module: ModuleCode,
    refId: string,
  ): Promise<boolean> {
    const rows: unknown[] = await this.db.query(
      `SELECT 1 FROM "approval" a
      WHERE a."companyId" = $1 AND a."refModule" = $2 AND a."refId" = $3 AND a."deleteYn" = 'N'
      AND (a."submitterId" = $4 OR EXISTS (
        SELECT 1 FROM "approval_step" s WHERE s."companyId" = a."companyId"
        AND s."approvalId" = a."approvalId" AND s."userId" = $4
      )) LIMIT 1`,
      [user.companyId, module, refId, user.userId],
    );
    if (rows.length) return true;
    if (module !== 'PERREQ') return false;
    const viaPermit: unknown[] = await this.db.query(
      `SELECT 1 FROM "work_permit" p
      JOIN "approval" a ON a."companyId" = p."companyId" AND a."refModule" = 'PERMIT'
        AND a."refId" = p."workPermitId" AND a."deleteYn" = 'N'
      WHERE p."companyId" = $1 AND p."refId" = $2 AND p."refModule" = 'PERREQ' AND p."deleteYn" = 'N'
      AND (a."submitterId" = $3 OR EXISTS (
        SELECT 1 FROM "approval_step" s WHERE s."companyId" = a."companyId"
        AND s."approvalId" = a."approvalId" AND s."userId" = $3
      )) LIMIT 1`,
      [user.companyId, refId, user.userId],
    );
    return viaPermit.length > 0;
  }

  private async departmentContains(
    companyId: string,
    root: string,
    target: string,
  ): Promise<boolean> {
    const rows: unknown[] = await this.db.query(
      `WITH RECURSIVE scope_departments AS (
      SELECT "deptId" FROM "department" WHERE "companyId" = $1 AND "deptId" = $2 AND "deleteYn" = 'N'
      UNION
      SELECT d."deptId" FROM "department" d JOIN scope_departments p ON d."parentDeptId" = p."deptId"
      WHERE d."companyId" = $1 AND d."deleteYn" = 'N'
    ) SELECT 1 FROM scope_departments WHERE "deptId" = $3 LIMIT 1`,
      [companyId, root, target],
    );
    return rows.length > 0;
  }
}
