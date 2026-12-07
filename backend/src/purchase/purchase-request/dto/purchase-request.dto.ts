import { Type } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Matches,
  IsArray,
  ValidateNested,
} from 'class-validator';
export class PurchaseRequestItemDto {
  @IsOptional() @IsUUID() itemId?: string;
  @IsString() @MaxLength(50) materialId: string;
  @IsString() quantity: string;
  @IsOptional() @IsString() note?: string | null;
}
export class PurchaseRequestSaveDto {
  @IsOptional() @IsString() @MaxLength(50) documentNo?: string;
  @IsString() @MaxLength(200) title: string;
  @IsOptional() @IsString() @MaxLength(30) siteId?: string | null;
  @IsOptional() @IsString() @MaxLength(30) deptId?: string | null;
  @IsOptional() @IsString() @MaxLength(50) requesterId?: string;
  @IsOptional() @IsString() @MaxLength(50) priorityCode?: string | null;
  @IsOptional() @IsString() content?: string | null;
  @IsOptional() @IsString() note?: string | null;
  @IsOptional() @IsString() @MaxLength(50) attachmentId?: string | null;
  @IsOptional() @Matches(/^\d{8}$/) requestDate?: string | null;
  @IsOptional() @Matches(/^\d{8}$/) requiredDate?: string | null;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseRequestItemDto)
  items: PurchaseRequestItemDto[];
}
