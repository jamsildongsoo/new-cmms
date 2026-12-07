import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateWorkOrderResultDto {
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  content?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  attachmentId?: string | null;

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

  @IsOptional()
  @IsBoolean()
  closeYn?: boolean;
}
