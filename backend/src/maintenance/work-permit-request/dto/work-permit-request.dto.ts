import { Type } from 'class-transformer';
import {
  IsDefined,
  IsOptional,
  IsString,
  IsObject,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PermitDataDto } from '../../work-permit/dto/permit-data.dto';
export class SavePermitRequestDto {
  @IsOptional() @IsString() @MaxLength(50) documentNo?: string;
  @IsDefined() @ValidateNested() @Type(() => PermitDataDto) data: PermitDataDto;
  @IsOptional() @IsObject() formData?: Record<string, unknown>;
  @IsOptional() @IsObject() formTemplate?: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(50) attachmentId?: string | null;
}
export class CreatePermitRequestDto extends SavePermitRequestDto {
  @IsOptional() @IsString() @MaxLength(50) workPermitRequestId: string;
}
