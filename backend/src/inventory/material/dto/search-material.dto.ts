import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
export class SearchMaterialDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['materialId', 'materialName', 'typeCode']) searchType?:
    'materialId' | 'materialName' | 'typeCode';
  @IsOptional() @IsString() @MaxLength(200) searchVal?: string;
}
