import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export type EquipmentSearchType = 'equipmentId' | 'equipmentName' | 'typeCode';

export class SearchEquipmentDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['equipmentId', 'equipmentName', 'typeCode'])
  searchType?: EquipmentSearchType;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  searchVal?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() deptId?: string;
  @IsOptional() @IsString() parentEquipmentId?: string;
}
