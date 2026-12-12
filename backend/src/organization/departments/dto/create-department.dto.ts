import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @MaxLength(30)
  deptId: string;

  @IsString()
  @MaxLength(100)
  deptName: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  parentDeptId?: string | null;
}
