import { ForbiddenException } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { UserContext } from '../../auth/types/user-context.type';

/** 회사·활성 조건 뒤에 업무 문서의 사업장/부서 조회 범위를 추가한다. */
export function applyDocumentScope<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  alias: string,
  user: UserContext,
): SelectQueryBuilder<T> {
  if (user.accessScope === 'COMPANY_ALL') return query;
  if (user.accessScope === 'OWN_SITE' && user.siteId)
    return query.andWhere(`${alias}.siteId = :scopeSiteId`, {
      scopeSiteId: user.siteId,
    });
  if (user.accessScope === 'OWN_DEPARTMENT' && user.deptId)
    return query.andWhere(
      `${alias}.deptId IN (
        WITH RECURSIVE scope_departments AS (
          SELECT "deptId" FROM "department" WHERE "companyId" = :companyId AND "deptId" = :scopeDeptId AND "deleteYn" = 'N'
          UNION
          SELECT d."deptId" FROM "department" d JOIN scope_departments p ON d."parentDeptId" = p."deptId"
          WHERE d."companyId" = :companyId AND d."deleteYn" = 'N'
        ) SELECT "deptId" FROM scope_departments
      )`,
      { scopeDeptId: user.deptId },
    );
  throw new ForbiddenException(
    'Document access scope or affiliation is missing',
  );
}
