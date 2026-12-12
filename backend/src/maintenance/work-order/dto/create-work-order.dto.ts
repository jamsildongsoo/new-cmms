import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { WorkOrderItemDto } from './work-order-item.dto';

export class CreateWorkOrderDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  workOrderId: string;
  @IsOptional()
  @IsString()
  @MaxLength(50)
  documentNo?: string;
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  workOrderName: string;
  @IsOptional()
  @IsString()
  @MaxLength(50)
  plannerId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  refModule?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  refId?: string | null;
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  equipmentId: string;
  @Matches(/^\d{8}$/)
  workDate: string;
  @IsOptional()
  @IsString()
  @MaxLength(50)
  typeCode?: string | null;
  @IsOptional()
  @IsString()
  content?: string | null;
  @IsOptional()
  @IsString()
  note?: string | null;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkOrderItemDto)
  items?: WorkOrderItemDto[];
  @IsOptional()
  @IsString()
  @MaxLength(50)
  attachmentId?: string | null;
}
