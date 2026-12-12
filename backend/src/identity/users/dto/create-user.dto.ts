import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';
import { AccessScope } from '../entities/user.entity';

export class CreateUserDto {
  @IsString()
  userId: string;

  @IsString()
  password: string;

  @IsString()
  userName: string;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  phoneNumber?: string | null;

  @IsOptional()
  @IsString()
  userTitle?: string | null;

  @IsOptional()
  @IsString()
  position?: string | null;

  @IsString()
  roleId: string;

  @IsString()
  siteId: string;

  @IsString()
  deptId: string;

  @IsIn(Object.values(AccessScope))
  accessScope: AccessScope;
}
