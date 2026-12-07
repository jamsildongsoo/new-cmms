import { IsObject, IsString, MaxLength } from 'class-validator';

export class SaveWorkPermitTemplateDto {
  @IsString()
  @MaxLength(30)
  permitType: string;

  @IsObject()
  templateJson: Record<string, unknown>;
}
