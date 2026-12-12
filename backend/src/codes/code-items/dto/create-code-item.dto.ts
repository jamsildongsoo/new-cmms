import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateCodeItemDto {
  @IsString()
  codeId: string;

  @IsString()
  codeItemId: string;

  @IsString()
  codeItemName: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
