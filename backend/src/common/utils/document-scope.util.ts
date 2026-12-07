import { ForbiddenException } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { UserContext } from '../../auth/types/user-context.type';

/** 회사·활성 조건 뒤에 업무 문서의 사업장/부서 조회 범위를 추가한다. */
export function applyDocumentScope<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  alias: string,
  user: UserContext,
): SelectQueryBuilder<T> {
  query.andWhere(`${alias}.companyId = :scopeCompanyId`, {
    scopeCompanyId: user.companyId,
  });
  if (user.accessScope === 'COMPANY_ALL') return query;
  if (user.accessScope === 'OWN_SITE')
    return query.andWhere(`${alias}.siteId = :scopeSiteId`, {
      scopeSiteId: user.siteId,
    });
  if (user.accessScope === 'OWN_DEPARTMENT') {
    if (!user.deptId)
      throw new ForbiddenException('Document department scope is missing');
    return query
      .andWhere(`${alias}.siteId = :scopeSiteId`, {
        scopeSiteId: user.siteId,
      })
      .andWhere(`${alias}.deptId = :scopeDeptId`, {
        scopeDeptId: user.deptId,
      });
  }
  throw new ForbiddenException(
    'Document access scope or affiliation is missing',
  );
}
