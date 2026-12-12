import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export const APPROVAL_SEARCH_TYPES = [
  'approvalId',
  'documentNo',
  'approvalName',
  'submitterId',
] as const;

export class ApprovalQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  searchVal?: string;

  @IsOptional()
  @IsIn(APPROVAL_SEARCH_TYPES)
  searchType?: (typeof APPROVAL_SEARCH_TYPES)[number];
}
