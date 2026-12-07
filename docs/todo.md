# 개발 TODO 및 정책 정합성

기준일: 2026-12-07

이 문서는 현재 개발 단계에서 모듈별 후속 검토·수정 항목을 관리한다. 완료된 항목은 구현과 문서가 모두 확인된 경우에만 체크한다.

## 공통

- [x] `common/policy/DocumentPolicyService`를 우선 구현·적용한다. 범위(scope), 상태(status), 작성자(owner)의 원자적 검사와 목록 조회용 조건 조합만 제공한다.
- [x] 공통 서비스는 모듈별 업무 규칙을 결정하는 `assertEditable`을 제공하지 않는다. 각 업무 Service가 필요한 메서드를 조합하고 전용 조건을 추가한다.

### DocumentPolicyService 메서드

| 메서드 | 주요 로직 | 사용 범위 |
|---|---|---|
| `applyDocumentScope(query, user)` | 사용자의 `accessScope`에 따라 `companyId`는 기본 적용하고, 사업장 scope는 `siteId`, 부서 scope는 `deptId`를 정확히 일치시킨다. 하위 부서 재귀는 사용하지 않는다. | PM·작업의뢰·작업오더 계획·허가·구매 등 일반 업무문서 목록/상세/변경 대상 재조회 |
| `applyInventoryScope(query, user)` | 재고는 부서 scope를 사용하지 않고 회사 범위 안에서 `siteId`를 기준으로 제한한다. 회사 scope는 회사 전체, 사업장 scope는 동일 사업장만 허용한다. | 재고전표·재고현황·입출고 내역·월 수불부 |
| `assertStatus(document, expected)` | 문서의 현재 상태가 기대 상태인지 검사하고 불일치 시 공통 도메인 오류를 반환한다. | `DRAFT` 수정, `C` 작업오더 결과 진입 등 상태 전이 전 검사 |
| `assertDraft(document)` | `assertStatus(document, DRAFT)`의 명시적 단축 메서드. | 결재 전 일반 업무문서 수정 |
| `assertConfirmed(document)` | `assertStatus(document, C)`의 명시적 단축 메서드. | 승인 완료 작업오더의 실적 입력 진입 |
| `assertOwner(document, userId)` | `createdBy` 또는 모듈이 지정한 소유자 필드와 현재 사용자를 비교한다. 소유자 불일치 시 수정/취소를 거부한다. | 일반 업무문서의 초안 수정·삭제, 결재문서의 초안 수정·상신 취소 |

### 적용 원칙

- [ ] 일반 업무문서의 조회·변경 대상은 먼저 `applyDocumentScope`가 적용된 내부 조회 함수로 재조회한 뒤 상태·owner를 검사한다.
- [x] 재고의 조회 대상은 `applyInventoryScope`가 적용된 내부 조회 함수로 제한한다. 재고는 저장 즉시 확정되고 수정이 없으므로 일반 문서용 owner/status 검사를 적용하지 않는다.
- [ ] 표준 경로에서 scope를 적용한 뒤 별도 `assertScope`를 중복 호출하지 않는다. scope 없는 직접 Entity 조회가 필요한 예외 경로만 별도 검토한다.
- [ ] 작업오더 결과는 부모 작업오더에 `applyDocumentScope`와 `assertConfirmed`를 적용하고, 결과의 수정 가능 여부는 `work_order_result.closeYn`으로 판단한다. 결과에는 owner 검사를 적용하지 않는다.
- [ ] 결재문서는 일반 `DocumentPolicyService` scope를 적용하지 않는다. 초안 수정·상신 취소는 `assertOwner`, 승인·반려·조회는 결재 참여자 및 결재 Service 규칙으로 검사한다.
- [ ] 조직관리·공통코드·권한 모듈은 `DocumentPolicyService` 대상에서 제외하고 Controller 권한 및 모듈별 권한으로 관리한다.
- [ ] Controller는 인증·기능 권한을 검사하고, Service는 DocumentPolicyService의 scope/status/owner 검사와 업무 규칙을 조합한다.
- [ ] `document-status`, `document-scope`, `document-owner`에 흩어진 기존 인라인 검사를 단계적으로 이관하고 동일 조건의 중복 구현을 제거한다.
- [ ] 메서드별 정상·범위 불일치·상태 불일치·owner 불일치 테스트를 추가하고 각 업무 Service의 조합 테스트를 별도로 둔다.
- [ ] 사용자 입력 화면에서 `siteId`를 필수로 검증하고 회사·사업장·부서 값을 서버에서 재결정
- [ ] 개발 DB의 기존 nullable `siteId` 컬럼을 필수 컬럼으로 정리할 때 기존 데이터 사전 점검 절차 확정
- [ ] 변경된 문서 정책에 맞춰 서비스 테스트·통합 테스트·프런트 타입 계약을 갱신

## 설비 마스터

- [ ] 목록 12-grid: 설비번호 2, 설비명 3, 유형 1, 사업장 1, 부서명 2, 제조사 2, 상태 1 확인
- [ ] 입력 화면의 상위설비 헬퍼와 설비명 조회 동작 확인
- [ ] `siteId` 필수 저장 및 사업장 변경·삭제 시 하위 설비 제약 테스트

## 예방점검(PM)

- [ ] `preventive_maintenance_item` API의 추가·삭제·순서 변경·저장·조회 동작 확인
- [ ] PM 상세 항목의 PK(`companyId`, `pmId`, `itemId`)와 사용자 입력 순서 처리 확정
- [ ] 점검값 추세 조회를 위한 설비별·항목별 조회 API와 인덱스 검토
- [ ] PM 입력 화면에서 설비 코드·설비명이 함께 표시되는 헬퍼 동작 확인
- [ ] 부서 선택 목록을 사업장 내 활성 부서 및 포괄 부서 정책에 맞게 확정
- [ ] 기존 PM `items` JSONB 컬럼 제거 또는 호환 처리 여부를 개발 DB 기준으로 확정

## 작업의뢰·작업오더

- [x] 작업의뢰 외부 모듈 경로를 `/work-order-request`로 변경하고 백엔드·프런트 디렉터리 및 파일명을 `work-order-request` 기준으로 정리한다. 내부 권한/참조 코드 `WRKREQ`와 DB 테이블은 호환성을 위해 유지한다.
- [ ] 작업의뢰에서 작업오더 생성 진입 및 작업오더 직접 참조 입력의 동일 동작 확인
- [ ] 작업오더 참조문서는 작업의뢰만 허용하고 사용자가 문서번호를 직접 입력하도록 확정
- [x] 작업오더 계획 저장·결재 완결 후 동일 문서에서 실적 입력을 활성화
- [x] `orderKind` 잔여 참조를 제거하고 작업오더 계획·결과를 하나의 문서 흐름으로 정리
- [x] 작업오더 계획 화면을 `create/edit`와 `view`로 구분하고 `C` 문서의 계획 수정 진입 차단
- [x] `work_order_item`에 `item`, `workMethod`, 정수형 `cost`, 정수형 `labor`를 저장하고 `result` 컬럼·DTO·화면 입력 제거
- [x] 예방점검 개별항목 입력처럼 작업오더 항목을 1행 테이블(`항목 4 / 작업방법 4 / 비용 1 / 공수 1 / 순서·삭제 2`)로 구성하고 `sequence` 및 위·아래 이동 처리
- [x] 화면 제목은 `cost = 외부비용`, `labor = 내부공수(M/H)`로 표시하되 API·Entity 필드명은 `cost`, `labor` 유지
- [x] 계획 비용·공수는 `work_order_item` 합계로 조회하고 헤더에 계획 합계 표시
- [x] `requesterId` 대신 nullable `plannerId`를 반영하고 담당자는 시스템 자동 지정하지 않으며 초안에서 입력
- [x] `work_order_result`를 `companyId + workOrderId` 1:1 키로 추가하고 `content`, `attachmentId`, 정수형 `cost`, 정수형 `labor`, `closeYn` 및 감사필드 저장
- [x] 결과 API를 작업오더 계획 API와 분리: `GET /work-order/:id/result` 조회, `PUT /work-order/:id/result` 생성·임시수정·Close 처리
- [x] 결과 API는 부모 `status = C`, document-scope, `WRKORD:update`를 검사하고 작성자 제한은 적용하지 않음
- [x] 결과가 없으면 PUT으로 create, 결과가 있고 `closeYn = N`이면 edit, `closeYn = Y`이면 view만 허용
- [x] 결과 내용·첨부·비용·공수 없이도 `closeYn = true`로 저장할 수 있도록 결과 행 생성
- [x] 결과 저장 시 `work_order` 및 `work_order_item`을 수정하지 않고 `work_order_result`만 변경하며 Close 후 PUT·첨부 변경 차단
- [x] 실적 입력 모달은 작업오더 상세 `view` 화면의 버튼으로 접근하고 `C` 문서에서 결과 입력/조회
- [x] 실적 모달을 화면 약 50% 폭으로 구성하고 실적 `cost`·`labor`를 1행 6:6으로 배치
- [x] 작업오더 목록은 12-grid(`문서번호 2 / 작업명 3 / 설비 2 / 유형 1 / 부서 1 / 담당자 1 / 상태 1 / 결과 1`)로 구성
- [x] 작업오더 목록은 `work_order.status`와 `work_order_result.closeYn`을 조회해 결과 없음·미종결은 `결과입력중`, 종결은 `결과입력`으로 표시
- [x] 계획 첨부와 결과 첨부를 분리하고 결과 첨부의 부모 scope·`WRKORD:update`·Close 상태 접근 검증을 구현
- [ ] 공통 `document-status`, `document-owner`, `document-scope`, `document-editable`을 작업오더 계획·결과 API에 적용하고 타 업무 모듈에서 재사용 가능하도록 정리
- [x] 생성 시 `siteId`, `deptId`는 인증 Context 기본값으로 서버 결정하고 화면에서 읽기 전용 처리하며 `createdBy`·감사 사용자에는 Context `userId` 사용
- [ ] 작업오더 목록·상세·수정·결과 대상 조회에 scope를 적용하고 내부 결재 연계의 무검사 호출 범위를 명시

## 작업허가 의뢰·작업허가·양식관리

- [x] 작업허가 의뢰와 작업허가 API·화면을 분리하고 양쪽에 `DocumentPolicyService`의 scope + DRAFT + owner 검사를 적용
- [x] 작업허가 의뢰/작업허가 첨부는 `attachmentId` 공통 첨부로 입력 화면에서 관리
- [x] 작업허가 양식관리 API와 관리자 화면 추가: 허가서 종류별 현재 양식 1개, 구역·행·2/3/4열·input/textarea/checkbox/date/number·필수 여부 저장
- [x] 작업허가 입력 화면에서 관리자 양식을 렌더링하고 입력값을 `formData` JSONB로 저장
- [x] 작업허가 목록을 의뢰서(`문서번호 2 / 요청명 3 / 설비명 2 / 요청일 1 / 사업장 1 / 부서 1 / 요청자 1 / 상태 1`)와 허가서(`문서번호 2 / 허가명 3 / 설비명 2 / From 1 / To 1 / 사업장 1 / 부서 1 / 상태 1`)로 구분
- [x] 양식관리 메뉴를 작업허가 메뉴 아래에 추가하고 `PERMIT:update` 권한으로 제한
- [ ] 기존 `documentFiles` 컬럼·DTO·필수서류 검증의 운영 스키마 제거 여부를 개발 데이터 확인 후 확정(현재 기존 데이터 호환을 위해 서버 레거시 필드는 유지)
- [ ] 양식 JSON 변경 시 기존 작업허가의 저장 양식 스냅샷 보존 정책을 `formData`와 함께 확정

### DocumentPolicy 적용 기준

- [ ] PM·작업의뢰·작업오더 계획·허가요청·작업허가·구매요청·구매발주는 조회·변경 대상 재조회 시 `applyDocumentScope`, 수정 시 `assertStatus(DRAFT) + assertOwner(createdBy)`를 호출
- [ ] 작업오더 결과는 결과 전용 Service 함수로 일반 editable을 추상화하지 않고 부모 작업오더 scope·C 상태 및 결과 `closeYn`을 직접 확인
- [ ] 재고전표는 `applyInventoryScope`를 사용하고, OWN_DEPARTMENT도 부서가 아닌 사업장으로 제한
- [x] 재고 보고서(재고현황·입출고 내역·월 수불부)는 `applyInventoryScope`를 사용하고, OWN_DEPARTMENT도 부서가 아닌 사업장으로 제한
- [ ] 재고전표의 저장 즉시 확정·기간 잠금·창고 유효성·잔고 반영·마지막 전표 취소·역분개는 `InventoryService` 전용 로직으로 유지
- [ ] 재고전표 저장은 즉시 확정하고, 취소는 마지막 전표 여부 확인 후 Service 트랜잭션에서 역분개 처리
- [x] 결재문서는 `DocumentPolicyService` scope를 호출하지 않고, 초안 수정·상신 취소는 `assertOwner(createdBy)`, 승인·반려·조회는 참여자, 상태 전이는 결재 Service에서 행위별로 처리
- [ ] 조직관리·공통코드·권한 등 마스터 모듈은 DocumentPolicyService 대상에서 제외하고 Controller 권한과 모듈별 업무 권한만 관리
- [ ] 회사 기준 마스터·거래처·자재는 필요 시 회사 조건만 적용하되 일반 업무문서의 status/owner 정책을 적용하지 않음
- [ ] 각 업무 Service가 공통 `DocumentPolicyService`의 기본 검사를 직접 호출하고, 중앙 `assertEditable`이 모든 모듈 정책을 결정하지 않도록 유지
- [ ] 각 모듈의 공통 scope 함수·공통 검사·전용 로직을 다음 표와 테스트로 고정한다.

| 모듈 | scope mode | 공통 검사 | 모듈 전용 로직 |
|---|---|---|---|
| PMAINT | `applyDocumentScope` | scope + DRAFT + createdBy owner | 점검일·항목·설비·결재 전 필수값 |
| WRKREQ | `applyDocumentScope` | scope + DRAFT + createdBy owner | 작업의뢰 상태·작업오더 참조 |
| WRKORD 계획 | `applyDocumentScope` | scope + DRAFT + createdBy owner | 계획 항목·cost/labor·결재 |
| WRKORD 결과 | 부모에 `applyDocumentScope` | 부모 scope + 부모 C | result closeYn·결과 content/첨부/cost/labor |
| PERREQ | `applyDocumentScope` | scope + DRAFT + createdBy owner | 허가요청 데이터 검증 |
| PERMIT | `applyDocumentScope` | scope + DRAFT + createdBy owner | 발급자·승인자 유효성, 허가 조건 |
| PURREQ | `applyDocumentScope` | scope + DRAFT + createdBy owner | 요청 품목·수량 검증 |
| PURORD | `applyDocumentScope` | scope + DRAFT + createdBy owner | 구매요청 원문·발주 품목 검증 |
| INVDOC | `applyInventoryScope` | site scope만 | 저장 즉시 확정·기간잠금·역분개·취소 |
| STOCK | `applyInventoryScope` | site scope만 | 현재고·입출고 내역·월 수불부 조회·집계 전용, 조회 권한은 `STOCK:read` |
| APPROV | 없음 | 일반 scope 미사용 | status·submitter owner·결재 참여자 |
| 조직/코드/권한 | 없음 또는 별도 company 기준 | DocumentPolicy 제외 | Controller 권한·모듈 업무 권한 |

## 결재·참조문서

- [ ] 결재 상신 시 원본 문서의 작성자·상태·회사·범위 검사 공통화 여부 확정
- [ ] 연계 결재 원본은 상신 후 임시저장을 비활성화하는 정책을 모듈별로 점검
- [ ] 참조문서가 수정 불가 상태일 때 결재문서 수정 가능 여부를 정책으로 확정
- [ ] 결재 목록의 `submittedAt`, `completedAt`, 제목, 작성자/부서/직책, 상태 표시 계약을 명세에 반영

## 게시판·기타 모듈

- [ ] 게시판 Tiptap JSON 본문 저장·본문 검색 제외 정책을 API와 문서에 반영
- [ ] 작업허가요청·작업허가·구매·재고 문서의 `siteId` 필수화와 범위 적용을 모듈별 점검
- [ ] 사용자 관리 화면의 사업장 필수 입력과 회사 전체 관리자 예외 정책을 구분

## 정책 문서 갱신 필요 항목

- [x] 회사·사업장·부서 범위: 하위 부서 재귀를 사용하지 않고 정확한 `companyId + siteId + deptId`로 조회
- [x] 업무문서의 `siteId`: 사용자 계정은 초기 관리자 예외로 nullable을 유지하되 업무문서는 필수화
- [x] 공통 검증 유틸리티: `document-status`, `document-scope`, `document-owner` 파일 생성
- [ ] 실제 Service 적용 전까지는 기존 인라인 상태·작성자·editable 검사와 공통 유틸리티가 혼재할 수 있으므로 전환 완료 필요
- [ ] `work-order`, 작업의뢰, 예방점검, 작업허가, 구매문서의 `editable()`/`assertEditable()`를 공통 editable 정책 Service 호출로 전환하고 모듈별 예외만 명시
- [ ] 명세의 PM·WO JSONB 구조를 현재의 item Entity 및 `work_order_result` 구조로 갱신
- [ ] 명세의 작업오더 계획/실적 별도 문서 참조 정책을 `work_order` 불변 + `work_order_result` 임시저장/Close 정책으로 갱신
- [ ] 개발 단계에서는 별도 DB migration을 추가하지 않으며, 운영 전 스키마 반영 시 `orderKind`, `laborItems`, `materials`, `costItems`, `work_order_item.result` 제거, `work_order_item.cost/labor` 추가 및 `work_order_result` 생성 migration을 별도로 작성
- [ ] 명세의 작업오더 화면을 예방점검 개별항목 테이블 패턴과 작업오더 12-grid 목록·입력 폼·결과 모달 기준으로 갱신
- [ ] 명세의 테스트 통과 수치와 실제 테스트 상태를 재검증 후 갱신
