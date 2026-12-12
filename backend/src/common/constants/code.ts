// 시스템 코드 그룹 원본. 프런트 그룹 선택지는 /system/metadata로 제공한다.
// 키만 공통 규약이며, UNIT 등 그룹 내부 항목은 회사별 DB에서 관리한다.
export const CODE_GROUPS = {
  EQUIP_TYPE: { codeGroupName: 'EQUIPMENT_TYPE', label: '설비 유형' },
  PMAINT_TYPE: { codeGroupName: 'PREVENTIVE_MAINTENANCE_TYPE', label: '예방점검 유형' },
  WRKORD_TYPE: { codeGroupName: 'WORK_ORDER_TYPE', label: '작업 유형' },
  MATL_TYPE: { codeGroupName: 'MATERIAL_TYPE', label: '자재 유형' },
  PURORD_TYPE: { codeGroupName: 'PURCHASE_ORDER_TYPE', label: '구매발주 유형' },
  UNIT: { codeGroupName: 'UNIT', label: '단위' },
} as const;

export type CodeGroupId = keyof typeof CODE_GROUPS;
export const CodeGroup = Object.fromEntries(
  Object.keys(CODE_GROUPS).map((key) => [key, key]),
) as { readonly [K in CodeGroupId]: K };

export function isCodeGroupId(
  value: string | null | undefined,
): value is CodeGroupId {
  return typeof value === 'string' && Object.hasOwn(CODE_GROUPS, value);
}
