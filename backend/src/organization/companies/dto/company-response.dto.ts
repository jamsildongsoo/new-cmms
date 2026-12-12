export interface CompanyResponseDto {
  companyId: string;
  companyName: string;
  registrationNumber: string | null;
  contactName: string | null;
  phoneNumber: string | null;
  note: string | null;
  deleteYn: string;
  createdBy: string;
  createdAt: Date;
  updatedBy: string | null;
  updatedAt: Date | null;
}
