import { PermitForm, PermitList } from '../work-permit/PermitPages'

/** 허가요청 전용 진입점. 입력 로직은 작업허가와 공유하지만 라우트와 화면 책임은 분리한다. */
export function PermitRequestListPage() {
  return <PermitList request />
}

export function PermitRequestFormPage() {
  return <PermitForm request />
}
