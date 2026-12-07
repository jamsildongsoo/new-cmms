import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class InspectionItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  itemId?: string;

  @IsString()
  @MaxLength(200)
  inspectionItem: string;

  @IsString()
  @MaxLength(500)
  standardValue: string;

  @MaxLength(500)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  measuredValue?: number | null;

  @IsString()
  @MaxLength(50)
  unit: string;
}
