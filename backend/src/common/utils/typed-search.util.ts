import { BadRequestException } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

/** 검색 유형은 서버가 지정한 SQL 식에만 매핑한다. 입력값은 항상 바인딩한다. */
export function applyTypedSearch<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  searchType: string | undefined,
  searchVal: string | undefined,
  columns: Record<string, string>,
) {
  if (searchType && !Object.prototype.hasOwnProperty.call(columns, searchType)) {
    throw new BadRequestException('Invalid searchType');
  }
  const keyword = searchVal?.trim();
  if (Boolean(searchType) !== Boolean(keyword)) {
    throw new BadRequestException('searchType and searchVal must be provided together');
  }
  if (!keyword) return;
  const expressions = [columns[searchType!]];
  const clause = expressions.map((column) => `${column} ILIKE :searchVal`).join(' OR ');
  query.andWhere(`(${clause})`, {
    searchVal: `%${keyword.replace(/[\\%_]/g, '\\$&')}%`,
  });
}
