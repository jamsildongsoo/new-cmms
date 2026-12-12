import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
// API 계약: frontend/src/modules/purchase/common/purchase.types.ts와 함께 수정한다.
export class PurchaseSearchDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['id', 'documentNo', 'purchaseRequestName', 'purchaseOrderName', 'createdBy']) searchType?: 'id' | 'documentNo' | 'purchaseRequestName' | 'purchaseOrderName' | 'createdBy';
  @IsOptional() @IsString() @MaxLength(200) searchVal?: string;
}
