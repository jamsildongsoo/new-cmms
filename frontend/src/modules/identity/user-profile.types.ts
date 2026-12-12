export interface UserProfile {
  companyId: string
  companyName: string | null
  userId: string
  userName: string
  siteId: string | null
  siteName: string | null
  deptId: string | null
  deptName: string | null
  roleId: string
  roleName: string | null
  userTitle: string | null
  position: string | null
  email: string | null
  phoneNumber: string | null
  accessScope: string
}
