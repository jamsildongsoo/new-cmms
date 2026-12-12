// 시스템 모듈 원본. 프런트 표시 목록은 /system/metadata로 제공한다.
// 코드는 권한·원문 참조·첨부·채번에 저장되는 고정 식별자다. URL이나 채번 여부를 뜻하지 않는다.
export const MODULES = {
  COMP: { moduleName: 'COMPANY', label: '회사' },
  SITE: { moduleName: 'SITE', label: '사업장' },
  DEPT: { moduleName: 'DEPARTMENT', label: '부서' },
  WHSE: { moduleName: 'WAREHOUSE', label: '창고' },
  USER: { moduleName: 'USER', label: '사용자' },
  ROLE: { moduleName: 'ROLE', label: '역할' },
  LOGHIST: { moduleName: 'LOGIN_HISTORY', label: '로그인 이력' },
  CODE: { moduleName: 'CODE', label: '공통코드' },
  BORD: { moduleName: 'BOARD', label: '게시판' },
  ATTACH: { moduleName: 'ATTACHMENT', label: '첨부파일' },
  EQUIP: { moduleName: 'EQUIPMENT', label: '설비' },
  PMAINT: { moduleName: 'PREVENTIVE_MAINTENANCE', label: '예방점검' },
  WRKREQ: { moduleName: 'WORK_REQUEST', label: '작업의뢰서' },
  WRKORD: { moduleName: 'WORK_ORDER', label: '작업오더' },
  PERREQ: { moduleName: 'WORK_PERMIT_REQUEST', label: '허가요청서' },
  PERMIT: { moduleName: 'WORK_PERMIT', label: '작업허가서' },
  MATL: { moduleName: 'MATERIAL', label: '자재' },
  VENDOR: { moduleName: 'VENDOR', label: '거래처' },
  PURREQ: { moduleName: 'PURCHASE_REQUEST', label: '구매요청서' },
  PURORD: { moduleName: 'PURCHASE_ORDER', label: '구매발주서' },
  INVDOC: { moduleName: 'INVENTORY_DOCUMENT', label: '재고처리' },
  STOCK: { moduleName: 'STOCK_STATUS', label: '재고 현황' },
  MCLOSE: { moduleName: 'MONTHLY_CLOSING', label: '월 마감' },
  APPROV: { moduleName: 'APPROVAL', label: '결재문서' },
} as const;

export type ModuleCode = keyof typeof MODULES;
export const ModuleCode = Object.fromEntries(
  Object.keys(MODULES).map((code) => [code, code]),
) as { readonly [K in ModuleCode]: K };

export const MODULE_LIST = Object.entries(MODULES).map(
  ([code, definition]) => ({
    code: code as ModuleCode,
    moduleName: definition.moduleName,
    label: definition.label,
  }),
);
export function findModule(code: string) {
  return MODULE_LIST.find((module) => module.code === code);
}
