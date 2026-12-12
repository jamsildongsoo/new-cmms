import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDepartmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deptName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  parentDeptId?: string | null;
}
