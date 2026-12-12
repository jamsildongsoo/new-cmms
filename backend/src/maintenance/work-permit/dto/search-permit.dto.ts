import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
// API 계약: frontend/src/modules/maintenance/work-permit/permit.api.ts와 함께 수정한다.
export class SearchPermitDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['id', 'documentNo', 'workPermitName', 'workPermitRequestName', 'createdBy']) searchType?: 'id' | 'documentNo' | 'workPermitName' | 'workPermitRequestName' | 'createdBy';
  @IsOptional() @IsString() @MaxLength(200) searchVal?: string;
}
