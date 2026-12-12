import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { UserContext } from '../../auth/types/user-context.type';
import { DocumentStatus } from '../constants/document-status';

type DocumentWithPolicyFields = {
  companyId?: string;
  siteId?: string | null;
  deptId?: string | null;
  status?: string;
  createdBy?: string;
};

/** 업무문서의 범위·상태·작성자 원자 검사를 제공한다. 업무별 editable 정책은 각 Service가 조합한다. */
@Injectable()
export class DocumentPolicyService {
  applyDocumentScope<T extends ObjectLiteral>(
    query: SelectQueryBuilder<T>,
    alias: string,
    user: UserContext,
  ): SelectQueryBuilder<T> {
    query.andWhere(`${alias}.companyId = :policyCompanyId`, {
      policyCompanyId: user.companyId,
    });
    if (user.accessScope === 'COMPANY_ALL') return query;
    if (!user.siteId) throw new ForbiddenException('Document site scope is missing');
    query.andWhere(`${alias}.siteId = :policySiteId`, { policySiteId: user.siteId });
    if (user.accessScope === 'OWN_SITE') return query;
    if (user.accessScope === 'OWN_DEPARTMENT') {
      if (!user.deptId) throw new ForbiddenException('Document department scope is missing');
      return query.andWhere(`${alias}.deptId = :policyDeptId`, { policyDeptId: user.deptId });
    }
    throw new ForbiddenException('Document access scope or affiliation is missing');
  }

  applyInventoryScope<T extends ObjectLiteral>(
    query: SelectQueryBuilder<T>,
    alias: string,
    user: UserContext,
  ): SelectQueryBuilder<T> {
    query.andWhere(`${alias}.companyId = :policyCompanyId`, {
      policyCompanyId: user.companyId,
    });
    if (user.accessScope === 'COMPANY_ALL') return query;
    if (!user.siteId) throw new ForbiddenException('재고 조회 범위 또는 소속 사업장이 없습니다.');
    if (user.accessScope === 'OWN_SITE' || user.accessScope === 'OWN_DEPARTMENT') {
      return query.andWhere(`${alias}.siteId = :policySiteId`, { policySiteId: user.siteId });
    }
    throw new ForbiddenException('Inventory access scope or affiliation is missing');
  }

  assertStatus(document: DocumentWithPolicyFields, expected: DocumentStatus): void {
    if (document.status !== expected) {
      throw new ConflictException(
        expected === DocumentStatus.DRAFT
          ? 'Only draft (D) documents can be changed'
          : 'Only confirmed (C) documents can be processed',
      );
    }
  }

  assertDraft(document: DocumentWithPolicyFields): void {
    this.assertStatus(document, DocumentStatus.DRAFT);
  }

  assertConfirmed(document: DocumentWithPolicyFields): void {
    this.assertStatus(document, DocumentStatus.CONFIRMED);
  }

  assertOwner(document: DocumentWithPolicyFields, userId: string): void {
    if (document.createdBy !== userId) {
      throw new ForbiddenException('Only the owner(작성자) can change this document');
    }
  }
}
