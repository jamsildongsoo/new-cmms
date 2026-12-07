import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class WorkOrderItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  itemId?: string;

  @IsString()
  @MaxLength(200)
  item: string;

  @IsOptional()
  @IsString()
  workMethod?: string;

  @IsOptional()
  @IsString()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cost?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  labor?: number;
}
