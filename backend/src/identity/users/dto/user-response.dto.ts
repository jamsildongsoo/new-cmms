import { AccessScope } from '../entities/user.entity';

export interface UserResponseDto {
  companyId: string;
  userId: string;
  userName: string;
  email: string | null;
  phoneNumber: string | null;
  userTitle: string | null;
  position: string | null;
  roleId: string;
  siteId: string | null;
  siteName: string | null;
  deptName: string | null;
  deptId: string | null;
  accessScope: AccessScope;
  deleteYn: string;
  createdBy: string;
  createdAt: Date;
  updatedBy: string | null;
  updatedAt: Date | null;
}
