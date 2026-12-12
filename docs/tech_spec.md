# CMMS 기술 명세

현재 코드의 구조·저장 계약·검사 책임을 정의한다. 기준일: 2026-11-18. 업무 절차와 업무 판단 기준은 [제품 명세](prod_spec.md)가 원본이며 이 문서에서 반복하거나 변경하지 않는다. 배포 절차는 [설치 가이드](install_guide.md)를 따른다. 이 문서는 아키텍처, 인증 구현, 회사 격리, API·DTO 계약, Entity·migration, 공통 상수, 런타임·테스트 등 기술적인 사항만 관리한다. 저장 구조의 기준은 Entity와 DTO이며 현행 필드 목록은 이 문서 부록에 둔다. 별도 DB 명세 파일은 두지 않는다.

## 1. 구성

브라우저 React SPA → Nginx → NestJS → 같은 호스트의 PostgreSQL 컨테이너 구조다. Nginx는 Vite 정적 빌드와 `/api` 프록시를 제공하고 NestJS는 호스트 업로드 디렉터리를 사용한다. 브라우저 직접 DB 연결은 없다.

| 경로 | 책임 |
|---|---|
| frontend/src/main.tsx, app, layout | Router·AuthProvider·보호 경로·메뉴 |
| frontend/src/modules | 업무 화면·API·출력·결재 본문 생성 |
| frontend/src/shared | HTTP·토큰·공통 입력·인쇄·계산 |
| backend/src/auth | 로그인·현재 사용자·Passport JWT·권한 Guard |
| backend/src/identity, organization, codes | 사용자·역할·권한·조직·공통코드 |
| backend/src/maintenance | 설비·PM·작업의뢰·WO·허가요청·허가 |
| backend/src/purchase, inventory | 구매·거래처·자재·재고·월 마감 |
| backend/src/approvals, attachments, boards | 결재·로컬 파일·게시글/댓글 |
| backend/src/numbering | 문서번호·저장·첨부 연결 |
| backend/src/bootstrap, backend/src/database | 초기 회사·관리자와 DB migration |
| compose.yaml, nginx, postgres/init | 서비스·DB 계정·업로드 지속성·프록시 |

Controller는 인증·RBAC·DTO 경계, Service는 회사·scope·owner·상태·업무 조건을 담당한다. 프런트 Context와 버튼 숨김은 서버 접근 검사를 대체하지 않는다.

구매는 `purchase-request`와 `purchase-order`가 각자의 Controller·Service·DTO·Entity를 소유한다. 요청 Item은 요청 내부에, 발주 Item은 발주 내부에 둔다. 발주 Service는 요청 Service로 완결 요청을 조회해 최초 복사 데이터를 제공하고, 발주·품목을 하나의 트랜잭션으로 저장한다. allocation 엔티티는 제거했다. `purchase/common`에는 공통 문서 필드와 검색 DTO만 둔다. 결재는 업무별 Service의 상신 검증·상태 반영을 호출하고, 재고의 구매입고 분기는 발주 Service로 원본을 조회한다.

재고는 transactions(전표·대기 수령·취소), stock(창고 잔고 증감·전표 기반 보고서), monthly-closing(월 잠금)으로 구성한다. 회사 advisory lock과 호출자의 EntityManager를 공유하며 전체 재생·파생 테이블 교체는 하지 않는다.

## 2. 인증과 Context

1. 로그인은 회사+사용자로 활성 User를 조회하고 bcrypt 비밀번호를 비교한다.
2. HS256 JWT에 sub와 companyId, tokenVersion을 담고 만료시각을 부여한다. 비밀번호·권한 목록은 토큰에 넣지 않는다.
3. JwtAuthGuard는 Passport의 jwt 전략을 호출한다. 전략은 Bearer 토큰의 알고리즘·서명·만료와 필수 클레임 형식을 확인한다.
4. AuthService가 검증된 회사+사용자로 활성 사용자를 다시 읽고 현재 role/site/department/scope와 회사별 role_permission으로 UserContext를 구성한다.
5. CurrentUser는 이 서버 Context를 전달한다. body/query의 회사·작성자·권한을 인증 주체로 사용하지 않는다.

- DTO는 whitelist/forbidNonWhitelisted/transform을 적용한다. 데이터 식별자와 선택한 업무 요청자는 인증 사용자와 구분한다.
- React는 index.html→main.tsx→BrowserRouter/AuthProvider→RequireAuth→AppLayout 순으로 시작한다. useAuth는 useContext를 사용하고 업무 폼은 화면별 useState로 관리한다.
- localStorage에는 access token만 저장한다. 사용자·권한은 로그인 또는 `/auth/me` 응답을 메모리에 보관하며 JWT를 브라우저에서 해석해 권한으로 사용하지 않는다.
- 최초 복원 중에는 업무 화면을 가리고, 재인증 후 원래 경로·검색·해시로 이동한다. 통신 장애는 토큰을 보존하며 재시도를 제공한다.
- 현재 토큰의 401은 refresh를 한 번 시도하고, refresh가 거부되면 토큰·Context를 해제한다. 403은 세션을 유지한다. 이전 토큰의 늦은 401과 오래된 `/me` 응답은 새 세션을 덮어쓰지 않는다.
- storage 이벤트와 focus/visibility 복귀 시 사용자 정보를 갱신한다. 회사/사용자가 바뀌면 Outlet을 다시 생성하고 같은 사용자의 재조회는 입력 화면을 유지한다.
- 로그인은 access token과 7일짜리 HttpOnly·SameSite=Strict refresh 쿠키를 발급한다. access token 만료의 401에서는 `/auth/refresh`로 갱신하고 원 요청을 한 번 재시도한다. `/auth/logout`은 refresh 쿠키를 지우고 브라우저 토큰·Context를 정리한다. 비밀번호 변경·관리자 비밀번호 재설정에 따른 tokenVersion 증가, 사용자 삭제 또는 만료는 두 토큰을 무효화한다. 별도 서버 토큰 폐기 목록은 없다.

## 3. 회사 격리와 배포 경계

| 데이터 | 격리 기준 |
|---|---|
| 업무·조직·사용자·역할·코드 항목 | 인증 companyId가 PK와 조회/변경 조건에 포함 |
| 첨부 | 인증 회사+첨부 그룹 확인, 파일 경로에 회사 포함 |
| 결재 | 회사+상신자/결재선 참여자, 참조는 C만 조회 |
| 게시판 | 같은 회사 조회, 게시글/댓글별 createdBy 검사 |
| 권한 배정 | companyId+roleId+permissionId |
| 권한 정의 | 백엔드 MODULE_ACTIONS 상수, DB Permission 엔티티 없음 |

- 예방점검·작업의뢰·작업오더·허가요청·작업허가·구매요청·구매발주·재고전표는 회사·삭제 여부와 문서 범위를 적용한다. `common/utils/document-scope.util.ts`의 `applyDocumentScope`는 회사 전체·본인 사업장·본인 부서 범위를 공통화하며, OWN_DEPARTMENT는 하위 부서 재귀 없이 정확한 회사·사업장·부서 조건을 사용한다. 기존 서비스의 인라인 범위 검사는 공통 유틸리티 적용 후 제거한다. 마스터·회사 단위 보고·월마감·참여자 기반 결재·게시판은 기존 조회 정책을 유지한다.
- 권한 정의는 코드에서만 변경한다. GET /roles/permission-options는 상수 기반 배정 가능 권한과 moduleLabel을 반환한다. 역할 배정 변경은 해당 회사에만 적용하며 미지원 권한 입력은 거부한다. 매핑 교체는 역할 행 잠금과 트랜잭션으로 처리한다.
- 현재 단일 DataSource와 DB를 사용하며 PostgreSQL RLS나 고객별 DB 라우팅은 적용하지 않는다. 회사 조건은 애플리케이션에서 강제하고 DB 관리자 접근까지 격리하는 보장은 아니다.
- 고객별 DB 배포는 고객별 백엔드·DB 계정·JWT 비밀키·업로드 루트·백업을 분리하는 방식이 현재 구조와 맞는다. DB가 달라도 JWT 비밀키를 공유하면 동일 회사/사용자 ID 토큰을 재사용할 위험이 있다.
- 한 백엔드에서 여러 고객 DB를 동적으로 선택하려면 신뢰할 수 있는 고객 식별→토큰 검증→DB 연결 선택을 별도로 구현해야 한다. 요청 body의 companyId를 DB 접속 대상으로 사용하지 않는다.

## 공통 시스템 metadata

GET /api/system/metadata는 JWT 인증 사용자에게 모듈, 문서 상태, 코드 그룹, 수불 조합, 조회 범위, 권한 동작 및 결재선 유형의 코드·표시명을 제공한다. 모듈·코드 그룹의 영문명은 각각 moduleName/codeGroupName으로 제공하고 사용자 표시에는 label을 사용한다. 문서 상태 C의 공통 표시명은 ‘완결’이다. 사용자 보유 권한이나 회사별 DB 선택 목록은 포함하지 않는다.

프런트는 로그인 세션(회사+사용자) 단위 MetadataProvider에서 한 번 조회하고 Context로 공유한다. 복원·탭 포커스의 동일 사용자 인증 갱신과 화면 이동 때 다시 조회하지 않는다. 새 세션·페이지 새로고침은 다시 조회한다. 로딩 중 업무 화면을 기다리고 실패 시 재시도를 제공한다. 미등록 표시 코드는 원래 값을 표시한다. 코드 그룹 화면은 수신 목록으로 그룹을 선택·검사하고, 재고 수불 종류·상태·조회 범위 표시는 같은 응답을 재사용한다. 회사별 항목은 기존 업무 options API를 유지한다.

## 4. 모듈과 권한

MODULES는 backend/src/common/constants/modules.ts에 고정 모듈 코드와 전체 영문명·한글 표시명을 정의한다. ModuleCode는 여기서 파생하며 문서번호 접두사도 같은 코드를 사용한다. 프런트는 모듈·권한을 사용처에 직접 지정하고 백엔드 정의 경로를 주석으로 남긴다. 선택 목록·표시명은 metadata API에서 받으며 고정 코드 타입은 프런트에 직접 선언한다. 상세 대응표는 [코드·상수 관리 기준](#11-코드상수-관리-기준)을 참고한다.

- 권한은 WRKORD:read처럼 모듈 코드와 동작을 조합한다. 별도 rbac 플래그는 없다.
- 결재·첨부·게시판 Controller는 JWT를 적용하며 CRUD RequirePermission을 선언하지 않는다. 개별 업무 조건은 서비스에서 검사한다.
- bootstrap은 MODULE_ACTIONS의 지원 권한을 지정 회사 관리자 역할에 배정한다. 시작 시 Controller 조사나 Controller·상수 비교는 수행하지 않는다.
- MODULE_ACTIONS는 시스템 정의, Role/RolePermission은 회사별 배정이다. 기준정보 삭제는 기존 사용자 연결값을 자동 변경하지 않는다. 권한 회수는 배정 또는 사용자 정보를 변경한다.

## 5. 식별자와 요청 계약

| 업무 | prefix | 헤더 ID |
|---|---|---|
| PM / 작업의뢰 / WO | PMAINT / WRKREQ / WRKORD | pmId / workRequestId / workOrderId |
| 허가요청 / 허가 | PERREQ / PERMIT | workPermitRequestId / workPermitId |
| 구매요청 / 발주 | PURREQ / PURORD | requestId / orderId |
| 재고전표 / 결재 / 게시판 | INVDOC / APPROV / BORD | inventoryDocumentId / approvalId / boardId |

- 형식은 prefix-YYYYMM-00001, 범위는 회사+모듈+한국 시간 발급월이다. 발급 후 ID는 불변이며 월 99999건을 넘으면 오류다. documentNo는 별도 선택 입력 관리번호다.
- NumberSequence는 회사/약어/연월/lastSerial을 저장한다. 같은 범위의 pg_advisory_xact_lock을 획득한 transaction manager에서 조회·증가한다.
- 생성 POST는 요청 키 없이 매번 새 번호를 발급한다. DocumentRequest·Idempotency-Key는 사용하지 않는다. 저장 응답이 불확실하면 목록에서 확인하고, 저장된 문서의 편집은 해당 ID의 PATCH로 처리한다.
- 첨부·파일명·품목·배분·댓글은 내부 UUID다. 마스터는 사용자 관리 코드, 창고는 회사+사업장+창고 복합 키다.
- 날짜는 YYYYMMDD, 허가 기간은 YYYYMMDD:HH, 감사 시각은 timestamptz다. AuditEntity와 deleteYn은 별도로 정의한다.

### API 요청·필드 규칙

- 목록 검색 query는 `searchType`과 `searchVal`을 함께 사용한다. 예: `?searchType=materialName&searchVal=볼트`. 둘 다 생략하면 검색하지 않고, 한쪽만 전달하면 거부한다. `searchType`은 DTO의 허용 목록과 서비스의 고정 필드 매핑으로 검증하며, 요청값을 SQL 필드명으로 직접 쓰지 않는다. 검색 유형이 선택된 경우 해당 필드만 검색한다. 자동완성·디렉터리처럼 검색어 하나로 여러 고정 필드를 찾는 헬퍼 API는 `q`를 사용한다. `q`와 목록의 `searchVal`은 서로 다른 계약이다. 페이지·정렬·scope 조건은 검색 query와 분리한다.
- 목록 검색 유형은 실제 응답/Entity 필드와 맞춘 도메인 필드명을 사용한다. 예: `equipmentName`, `workOrderName`. 사용자에게 보이는 검색 라벨은 한국어로 표시한다.
- 업무 식별자는 `{domain}Id`, 사람이 읽는 기준정보 이름은 `{domain}Name`으로 짝을 맞춘다. 예: `siteId/siteName`, `equipmentId/equipmentName`, `pmId/pmName`, `workOrderId/workOrderName`. 업무 문서 제목도 도메인 이름 필드를 사용한다. 직책처럼 이름이 아닌 값은 `userTitle`처럼 소유 도메인을 붙인다. Entity·DTO·API 응답·프런트 타입·화면 상태에서 같은 개념에 같은 필드명을 쓴다.
- 프런트 API 타입과 백엔드 DTO는 각각 소유하고 별도 파일로 유지한다. 공유 패키지나 런타임 리플렉션으로 양쪽 정의를 생성·대조하지 않는다. 개발 테스트에서 생성·수정 요청 계약을 확인한다.
- PATCH DTO는 수정 가능한 요청 필드 전체를 명시하고, 해당 업무의 부분 수정 정책에 따라 필수·선택 여부를 정의한다. 필드 추가·삭제 시 프런트 요청 타입과 백엔드 DTO 및 입력 화면을 함께 검토하고 개발 테스트에서 누락을 잡는다. 별도의 런타임 DTO 비교기나 중복 검증 레이어는 두지 않는다. 인증·회사 범위·상태 등 서버 업무 검증은 기존 Service 책임을 유지한다.
- API 오류는 `code`와 `message`를 구분한다. 사용자 화면에 노출하는 문구는 한국어로 작성한다. 메시지 관리 필요성이 확인되면 Message class를 검토할 수 있으나 현재는 도입하지 않는다.

### 화면·레이아웃·스타일 기준

- 업무 화면은 목록과 입력/상세 화면의 배치 규칙을 공유한다. 데스크톱 콘텐츠는 12열 그리드를 기준으로 구성하고, 작은 화면에서는 한 열 또는 읽기 쉬운 열 수로 접는다. 입력 필드는 label과 control을 한 묶음으로 배치하고, 넓은 설명·본문은 여러 열을 차지하게 한다. 목록은 검색 조건, 주요 동작, 표, 페이지 이동의 순서를 유지한다. 목록별 업무 컬럼과 입력 항목은 도메인에 남긴다.
- 화면 간 공통 시각 요소는 색상, 글자 크기, 간격, 모서리, 테두리, 컨트롤 높이, 버튼 높이·상태, 표 헤더·행, 읽기 전용 표시, 포커스·비활성 상태다. 기준 구현은 `frontend/src/index.css`와 `frontend/src/shared/ui`의 Button, Input, Select, TypedSearchForm, DataTable, Pagination을 따른다. 색은 slate 계열을 바탕으로 하고 기본 동작은 blue, 위험 동작은 red로 구분한다. 새 화면은 기존 Tailwind 클래스와 공통 UI를 우선 사용한다.
- 레이아웃·색상·간격·반응형 배치는 Tailwind CSS 유틸리티로 화면에서 직접 표현한다. 같은 시각 패턴이 여러 화면에서 반복되고 의미가 안정된 경우에만 `@apply` 클래스나 공통 UI를 추가한다. 한 화면만의 배치나 특수 상호작용은 화면 안에 둔다. 범용 화면 생성기, 설정 기반 폼 엔진, 업무별 입력·표를 포괄하는 과도한 추상화는 만들지 않는다.

## 6. 조직과 공통코드

- Code 그룹은 backend common/constants/code.ts에서 정의한다. 영문 codeGroupName·한글 label을 유지하고 프런트 그룹 목록·표시명은 /system/metadata로 제공한다. 회사별 CodeItem은 기존 업무 options API에서 조회한다.
- CodeItem(code_item)의 PK는 companyId/codeId/codeItemId이며 name·sortOrder를 저장한다. Code 엔티티는 없다. 항목 삭제는 실제 삭제다. 업무 코드 검증도 회사 조건을 사용한다.
- 사업장·부서·역할은 활성 선택 목록을 제공하며 저장 시 별도 존재 검증은 하지 않는다. 부서는 사업장과 독립적이고 자기 참조만 서버에서 거부한다.
- 회사 정보는 인증 회사의 조회·수정만 제공한다. 사용자 응답에는 passwordHash를 포함하지 않는다.
- 조직관리 DTO의 문자열 최대 길이는 기존 DB 컬럼과 일치시킨다. 코드 30자·명칭 100자, 회사 사업자등록번호·전화번호 50자·담당자명 100자이며 text 비고에는 별도 길이 제한을 추가하지 않는다. 화면 입력 길이·너비는 이 한도 내에서 디자인에 맞춘다. 사업장·부서는 저장 응답의 정규화된 값으로 화면 상태와 상세 이동 경로를 설정한다.

## 7. 업무 저장 구조

| 영역 | 주요 Entity·구조 |
|---|---|
| 설비·PM | Equipment, PreventiveMaintenance, PreventiveMaintenanceItem |
| 작업의뢰·WO | WorkRequest, WorkOrder, WorkOrderItem |
| 허가 | WorkPermitRequest, WorkPermit(data·sections·필수서류 연결 JSONB) |
| 구매 | PurchaseRequest/PurchaseRequestItem, PurchaseOrder/PurchaseOrderItem, Vendor |
| 결재 | Approval(Tiptap JSONB), ApprovalStep |
| 게시판 | Board, BoardComment |
| 첨부 | Attachment, AttachmentItem |

- 설비 DTO의 varchar 길이는 DB 컬럼과 일치시키고 text 사양·비고에는 별도 길이 제한을 추가하지 않는다. 설비번호·설비명 부분검색은 %·_·역슬래시를 일반 문자로 처리한다. 목록은 서버 페이지네이션을 사용하고 사업장 및 선택한 검색 기준으로 조회한다. 목록의 트리 전환은 제공하지 않으며 상위 설비 선택에는 기존 트리 API를 사용한다. COMPANY_ALL은 회사 전체, OWN_SITE/OWN_DEPARTMENT는 본인 사업장만 조회·선택·변경할 수 있다.
- 설비 계층은 회사·사업장·활성 부모·순환을 검사한다. PM 완료 시 PM 날짜를 설비에 직접 반영하며 법정점검 값은 변경하지 않는다.
- WO의 PLAN은 C 작업의뢰, ACTUAL은 완결(C)된 계획 WO를 선택 참조한다. refModule/refId는 쌍으로 저장한다. 금액·시간 합계는 서버 계산이다.
- 허가요청은 신청 API로 C 처리하고, 허가는 GENERAL+선택 유형의 템플릿·발급자/승인자·실제 필수 첨부를 검증한다. 출력은 permitPrint.ts에서 유형별 A4 페이지를 생성한다.
- 구매요청은 수량만, 발주는 가격을 저장한다. 발주 refModule=PURREQ/refId는 원 요청 한 건의 선택적 참조이며 단독 발주에서는 둘 다 null이다. POST /purchase-order/request-preview는 {requestId}를 받아 제목·납기·본문·비고·새 품목 ID가 부여된 품목 배열을 반환한다. 저장·상신에서 요청 품목·수량과 일치 여부를 검사하지 않는다. 품목 spec은 발주 입력값을 저장하며 자재·단위와 양수 수량·금액 등 기본 검증은 유지한다.
- GET /purchase-order/request/:requestId/orders는 회사·문서 범위 내 연결 발주의 번호·관리번호·제목·상태·작성일을 반환한다. 반려·취소 이력을 포함하며 중복 발주를 차단하지 않는다.
- 구매 목록은 PurchaseSearchDto(page/limit/searchType/searchVal), {items,total,page,limit} 계약을 따른다. 기본 20건·최대 100건, 선택한 문서번호·관리번호·도메인명 필드 검색, 특수문자 리터럴 처리, createdAt/문서 ID 내림차순을 적용한다. 구매요청의 listForReference는 발주 작성용 전체 완결 선택 목록이다. 입고용 발주 목록은 재고 서비스가 회사·입고 예정 사업장 기준으로 직접 조회한다. 프런트 purchase.types.ts·각 api.ts와 함께 수정한다.
- 결재 본문은 type=doc인 Tiptap JSON만 허용한다. 결재 원본은 SOURCE_DOCUMENTS에 등록된 모듈만 허용한다. 결재와 합의의 미처리 최소 순번을 검사하며 참조는 처리 순번에서 제외한다.
- 원본 첨부는 원본 화면에서 관리하고 연계 결재에서 조회한다. 결재 결과 저장→원본 동기화는 순차 처리하며 실패를 로그와 정상 저장 응답의 sourceSyncWarning으로 알린다. 결재 결과는 유지하며 화면은 반환된 결재 상태와 안내를 표시한다.
- 게시판 목록은 서버 검색·페이지네이션을 사용하고 boardId·boardName·createdBy·createdAt만 반환한다. 본문 검색은 유지하되 본문은 상세 API에서만 반환한다. searchType·searchVal은 함께 전달하며 검색의 %·_·역슬래시는 일반 문자로 처리한다. 프런트는 조회 중·실패 시 이전 목록을 숨기고 실패 시 이전 조회 결과를 비운다. 페이지 범위 자동 보정은 추가하지 않는다.
- 게시글·댓글에는 상태 필드가 없다. 각각 owner를 검사하고 부모 행 잠금 아래 댓글 등록/변경·원문 삭제를 처리한다. 활성 댓글이 있으면 삭제를 거부한다.

## 8. 재고·금액·월 마감

| Entity / 테이블 | 역할 |
|---|---|
| InventoryDocument / inventory_document | 헤더, W/C/X, 전기일, 확정순번, confirmedBy/At, 취소 이력 |
| InventoryItem / inventory_item | 원 수량·정수 단가·확정 금액·참조 품목 |
| InventoryControl / inventory_control | InventoryService가 관리하는 회사별 확정순번 카운터. 문서번호 채번과 별개 |
| InventoryPeriodLock / inventory_period_lock | 회사·월 Open/Lock |
| StockBalance / stock_balance | 회사·사업장·창고·자재별 수량·금액 |

- InventoryService는 회사 잠금→권한 범위·기간·원본 검증→품목 금액 계산→전표/품목/잔고 저장 순서로 처리한다. 타창고출고는 같은 트랜잭션에서 W 입고도 저장하며 채번은 공통 정책대로 저장 전에 확보한다.
- StockProcessingService.apply는 해당 창고·자재만 갱신한다. 출고단가는 floor(잔고금액×10^6/스케일 수량)로 계산한다. 출고금액은 round(정수 단가×스케일 출고수량/10^6)이다. BigInt 정수 연산을 사용하고 수량 6자리 내부 정밀도를 유지한다. 전량 출고에도 잔액 전액 차감 분기를 두지 않으며 단수 잔액은 보존한다. 창고·사업장 보고서의 평균단가도 원 미만 버림을 적용한다. 취소는 저장 증감을 반대로 반영하며 반복 자재 품목은 역순이다. 음수 수량·금액은 거부한다.
- 재고 품목에는 note 필드를 두지 않는다. 출고단가·금액은 품목 필드에 저장하고, 이동입고는 원 출고의 수량·단가·금액을 복사하며 확정·취소 시 재계산하지 않는다.
- W 입고는 postingSequence/confirmedBy/confirmedAt=null이다. POST /inventory-document/:id/confirm {postingDate}는 수령 범위와 W 상태를 다시 확인하고 출고 전기일 이상·Open된 월에서 원 수량·금액을 그대로 반영한다. 확정 시 새 순번과 확정 감사정보를 기록한다.
- POST /inventory-document에는 read+create, confirm/cancel에는 read+update가 필요하다. 원문 조회는 사업장 범위를 따르고, 타 사업장 담당자는 자기 사업장 W 입고로 처리한다. 회사 내 수령 창고 지정은 출고 권한에 포함한다. 사용자별 창고 범위는 추가하지 않는다.
- GET /inventory-document/purchase-order/:id는 구매입고 전용 원문 API다. 제목·입고 사업장 siteId·전체 품목만 반환하며, 범용 reference/:module/:id와 별도 incoming API는 제거했다. 수령 대기는 일반 목록에서 type=IN/status=W로 조회한다.
- 구매입고 원본은 PURORD만 허용하고 COMPANY_ALL은 회사 전체, 나머지는 원본 toSiteId 기준으로 참조한다. 회사 잠금 안에서 같은 회사 유효 C 입고를 검사하므로 분할·중복 입고는 없다. 추가 유일 인덱스는 만들지 않는다.
- StockQueryService는 창고 현재고와 사업장 합계를 반환하고 수불은 C 헤더/품목에서 확정순번으로 조회한다. 재고 보고서는 현재고·확정 입출고 내역·월 단위 수불부로 구분한다. 현재고는 창고별 상세와 사업장별 합계를 별도 탭으로 제공하고, 수불부는 전기일 기준 기초·입고·출고·조정·기말을 산출한다. 세 보고서의 조회 권한은 `STOCK:read`로 통일하며, `OWN_DEPARTMENT`도 `siteId`만 적용한다. `ledger/valuation/transit/monthly` 테이블의 Entity와 실행 의존성은 두지 않고 확정 전표와 `stock_balance`에서 계산한다. 기존 DB 실물의 잔여 테이블 삭제는 별도 작업이다.
- 월 Open/Close는 잠금만 수행한다. summaryDirty·수불 재생성은 제거한다. 전월 마감 순서와 후속 마감월 소급 보호는 유지한다. 대기 입고는 월 마감을 막지 않는다.
- 수량 입력 2자리·DB 6자리, 단가·금액 정수, 내부 BigInt 계산을 유지한다. 조정은 signed quantity/amount이며 수량 0·금액 잔액을 허용한다. 표시 평균단가는 조회에서 계산하며 수량 0이면 null이다.
- 전환 대상 기존 재고 데이터가 없다는 전제로 자동 데이터 이관은 제공하지 않는다. 제거한 Entity의 기존 테이블은 자동 삭제한다고 가정하지 않는다.

## 9. 첨부와 파일 경계

- 첫 첨부는 UUID 그룹과 refModule, refId=null로 만든다. null 그룹을 다른 신규 문서와 공유하지 않고 attachmentId로 재사용한다.
- 문서 저장 경계는 같은 회사·모듈·기존 연결을 검사한다. 헤더 저장 후 그룹의 refId를 연결하며 같은 문서 재시도는 허용하고 다른 문서 재연결은 거부한다. 연결 실패가 앞선 문서 저장을 롤백하지 않는다.
- refModule은 MODULES에 등록된 키만 받는다. 파일 경로는 companyId/refModule/attachmentId/UUID.확장자이며 로컬 저장소는 절대경로·상위 경로·루트 밖 접근을 거부한다.
- 수신 단계에서 파일 크기·개수를 제한하고, 서비스에서 합계 용량·허용 MIME을 검사한다. 파일 저장 후 DB 메타데이터를 기록하며 고아 파일을 허용한다. 내용 기반 MIME 판별은 하지 않는다.
- 첨부 API는 JWT 인증 후 프런트의 첨부 키를 사용한다. 회사는 프런트 전송값과 관계없이 인증된 UserContext.companyId로 결정한다. 목록·업로드·다운로드·삭제에 회사+그룹을 확인하고, 개별 파일에는 항목 번호도 적용한다. 별도 첨부 owner/CRUD RBAC·원 호출 모듈 접근 권한 검사는 추가하지 않는다. 부모 문서의 disabled는 UI 추가·삭제 제어다.
- Nginx는 uploads를 공개하지 않는다. 첨부 상세 삭제는 실제 파일을 지우고 빈 헤더는 유지한다.

## 10. 런타임·검증

운영 배포는 Nginx·NestJS·PostgreSQL을 **동일한 물리 서버의 별도 Docker 컨테이너**에서 실행한다. 현재 외부 접속은 **HTTP 80**이며 브라우저 통신은 TLS로 암호화되지 않는다. NestJS 3000은 호스트에 공개하지 않는다. PostgreSQL 5432는 같은 호스트의 DB 클라이언트가 접속할 수 있도록 `127.0.0.1:5432`에만 바인딩한다.

```text
브라우저 ── HTTP :80 ── Nginx ── HTTP backend:3000 ── NestJS
                                             │
                                      postgres:5432
```

Nginx는 `/api` 요청을 `http://backend:3000`으로 전달한다. NestJS는 Compose 내부 이름 `postgres`로 DB에 연결한다. 이 호스트 내부 구간에는 별도 TLS를 구성하지 않는다.

외부 IP 접속은 `CMMS_BIND_ADDRESS`와 방화벽의 80 허용으로 설정한다. HTTPS로 전환할 때는 별도 인증서·443 설정을 추가해야 한다.

- Node.js 24, npm ci, NestJS/TypeORM/PostgreSQL, React/Vite를 사용한다. Compose는 세 서비스를 실행하고 고객별 값은 루트 .env에서 명시적으로 전달한다. 운영 프런트 API는 동일 출처 /api를 사용한다. 백엔드와 프런트는 빌드된 이미지를 사용하며 업로드는 UID/GID 1000의 호스트 디렉터리에 저장한다. DB 데이터는 /srv/new-cmms/data/postgres, 첨부는 /srv/new-cmms/data/uploads에 둔다. 개발 DB는 development에서만 synchronize=true를 허용하고 운영은 false 및 명시적 migration을 사용한다.
- Nginx는 /api prefix를 유지하고 SPA 경로는 index.html로 복원한다. API no-store, 해시 자산 immutable, index no-cache이며 본문 제한은 60 MiB다.
- /api/health는 SELECT 1의 성공/503만 제공한다. 스키마·관리자 준비나 전체 업무 정상성을 보장하는 검사는 아니다.
- 환경변수는 env.schema.ts와 .env 예시가 기준이다. `NODE_ENV=development`와 `DB_SYNCHRONIZE=true`를 함께 설정한 경우에만 연결된 개발 DB 스키마를 자동 동기화한다. 개발에서도 false로 끌 수 있으며 기본값은 false다. 배포는 `NODE_ENV=production`, `DB_SYNCHRONIZE=false`를 사용한다. test는 자동 검사 전용이며 개발 외 모드에서 true이면 시작을 거부한다. JWT_ACCESS_SECRET/EXPIRES_IN과 local 업로드 설정을 사용한다.
- PostgreSQL 전용 잠금·재귀 조회·JSONB 사용을 허용한다. 잠금은 transaction manager와 일관된 순서로 적용하고 사용자 편집 대기 동안 유지하지 않는다.
- 빌드·lint·Jest를 기본 검사로 사용한다. SQL/HTTP 테스트는 독립 PGlite DB, 브라우저 테스트는 빌드된 SPA와 API fixture를 사용하며 실제 사용 DB를 변경하지 않는다. 다중 PostgreSQL 세션 잠금 경합과 실제 Docker/TLS/백업 복구는 배포 환경에서 검증한다.

## 11. 코드·상수 관리 기준

프런트와 백엔드는 독립 실행·빌드한다. 루트 shared 폴더나 공유 패키지는 추가하지 않는다. 실행 시 사용하는 공통 목록·표시명의 원본은 백엔드 상수이며 프런트는 /system/metadata 응답을 공유한다. 프런트 고정 코드 타입은 직접 선언하고, 화면의 모듈·권한 사용처에는 인라인 코드와 백엔드 원본 경로 주석을 둔다. 시스템 코드 변경 시 관련 API 계약·타입·사용처를 개발 단계에서 함께 수정한다. Controller·MODULE_ACTIONS 비교 조사는 추가하지 않는다.

| 백엔드 원본 | 프런트 사용 방식 |
| --- | --- |
| common/constants/modules.ts | metadata의 모듈 목록·표시명, 화면에는 인라인 모듈 코드·MODULE_PATHS |
| common/constants/code.ts | metadata의 코드 그룹 목록, 회사별 항목은 업무 options API |
| common/constants/document-status.ts | metadata의 상태 표시명, 프런트 DocumentStatus는 타입만 선언 |
| common/constants/permissions.ts | MODULE_ACTIONS에서 permission-options 생성, 화면 권한은 인라인 문자열 |
| identity/users/user.constant.ts | metadata의 조회 범위 선택·표시 목록 |
| inventory/inventory.constant.ts | metadata의 수불 조합, 프런트 수불 타입은 직접 선언 |
| approvals/approval.constant.ts | metadata의 결재선 유형 표시명, 프런트 유형·결과는 타입만 선언 |

위 경로는 각각 backend/src, frontend/src 기준이다. 모듈 코드는 URL과 별개이며 프런트 MODULE_PATHS가 기존 라우트와 연결한다. 권한은 `{모듈 코드}:{동작}` 형식이다. 메뉴는 모두 표시하며 프런트 권한은 업무 화면 조회·버튼 제어용이고 실제 요청은 백엔드 Controller/Guard가 검사한다. 별도 rbac 플래그는 없다. 삭제 여부는 Y/N을 그대로 사용한다.

### 모듈 코드

| 기존 식별값 | 고정 코드 | 전체 이름 | 표시명 |
| --- | --- | --- | --- |
| company | COMP | COMPANY | 회사 |
| site | SITE | SITE | 사업장 |
| department | DEPT | DEPARTMENT | 부서 |
| warehouse | WHSE | WAREHOUSE | 창고 |
| user | USER | USER | 사용자 |
| role | ROLE | ROLE | 역할 |
| login_history | LOGHIST | LOGIN_HISTORY | 로그인 이력 |
| code | CODE | CODE | 공통코드 |
| board | BORD | BOARD | 게시판 |
| attachment | ATTACH | ATTACHMENT | 첨부파일 |
| equipment | EQUIP | EQUIPMENT | 설비 |
| preventive_maintenance | PMAINT | PREVENTIVE_MAINTENANCE | 예방점검 |
| work_request | WRKREQ | WORK_REQUEST | 작업의뢰서 |
| work_order | WRKORD | WORK_ORDER | 작업오더 |
| work_permit_request | PERREQ | WORK_PERMIT_REQUEST | 허가요청서 |
| work_permit | PERMIT | WORK_PERMIT | 작업허가서 |
| material | MATL | MATERIAL | 자재 |
| vendor | VENDOR | VENDOR | 거래처 |
| purchase_request | PURREQ | PURCHASE_REQUEST | 구매요청서 |
| purchase_order | PURORD | PURCHASE_ORDER | 구매발주서 |
| inventory_document | INVDOC | INVENTORY_DOCUMENT | 재고처리 |
| stock_status | STOCK | STOCK_STATUS | 재고 현황 |
| monthly_closing | MCLOSE | MONTHLY_CLOSING | 월 마감 |
| approval | APPROV | APPROVAL | 결재문서 |

자동채번 여부는 각 업무 Controller가 createDocument를 호출하는지로 결정한다. 등록부에 플래그나 별도 대상 목록을 두지 않는다. 코드는 문서번호 접두사로도 사용한다. 기존 문서 모듈의 접두사는 유지된다.

### 코드 그룹

| 전체 이름 | 저장·조회 키 | 표시명 |
| --- | --- | --- |
| EQUIPMENT_TYPE | EQUIP_TYPE | 설비 유형 |
| PREVENTIVE_MAINTENANCE_TYPE | PMAINT_TYPE | 예방점검 유형 |
| WORK_ORDER_TYPE | WRKORD_TYPE | 작업 유형 |
| FAILURE_CAUSE_TYPE | FAILURE_CAUSE_TYPE | 고장 원인 유형 |
| WORK_PERMIT_TYPE | PERMIT_TYPE | 작업허가 유형 |
| MATERIAL_TYPE | MATL_TYPE | 자재 유형 |
| PURCHASE_REQUEST_TYPE | PURREQ_TYPE | 구매요청 유형 |
| PURCHASE_ORDER_TYPE | PURORD_TYPE | 구매발주 유형 |
| UNIT | UNIT | 단위 |

UNIT 내부 항목은 회사별 공통코드 관리에서 등록한다. 단위 환산은 하지 않는다. 자재 기본단위·작업 투입자재 단위·예방점검 상세 단위는 동일 UNIT 그룹을 조회한다. 구매·재고의 자재 단위는 기존처럼 자재 기본단위를 따른다. 이미 저장된 값이 선택 목록에 없으면 기존 값을 표시·보존한다.

PRIORITY는 프런트 work-order-request/priority.ts의 상·중·하 고정 참고값이다. 입력·목록·검색이 같은 옵션을 사용하고, 백엔드는 문자열 저장·검색만 하며 공통코드 목록 조회·허용값 검증을 하지 않는다. CURRENCY는 KRW 고정을 유지한다. 고장코드 그룹 재설계는 이번 변경에서 제외한다.

### 채번·저장

createDocument는 회사·모듈·한국시간 발급월별 순번을 확정하고 문서를 저장한 뒤 첨부를 연결한다. saveDocument는 전달받은 ID로 저장하며 채번하지 않는다. 채번 DB 잠금과 5자리 순번, 실패 번호 미재사용 정책은 유지한다.

DocumentRequest 엔티티·Idempotency-Key·프런트 요청 키·생성 복구 로직은 제거했다. 생성 POST는 매번 새 번호를 발급한다. 응답이 불확실하면 목록에서 저장 여부를 확인한다. 화면의 저장 중 버튼 비활성화는 유지한다.

## 12. API·저장·검증 계약

### 사용자 설정·로그인 이력 API

상단 사용자 메뉴에서 **내 정보 수정**, **비밀번호 변경**, **로그아웃**을 제공한다. 관리자 사용자 조회 권한 없이 본인 정보를 조회·수정할 수 있다.

본인 정보와 비밀번호 관리는 백엔드·프런트 모두 identity 모듈이 담당한다. auth는 로그인·JWT·권한 검사·로그인 이력과 인증 문맥을 반환하는 `GET /api/auth/me`를 담당한다. 기존 `/api/auth/profile`, `/api/auth/password` 경로는 사용자 API로 옮겼다. 비밀번호 정책은 서비스 코드에 유지하며 비밀번호 이력을 별도로 저장하지 않는다.

| API | 동작 |
| --- | --- |
| `GET /api/users/me/profile` | 로그인한 본인의 이름·회사·사업장·부서·직책·직위·역할·조회 범위·연락처 |
| `PATCH /api/users/me/profile` | 본인의 이메일·전화번호 수정. 빈 값은 null로 저장 |
| `PATCH /api/users/me/password` | 현재 비밀번호 확인 후 새 비밀번호 저장 |

사용자·회사 ID는 JWT로 결정한다. 프로필 수정에서 이름·소속·역할·권한·비밀번호·토큰 버전 등 추가 필드를 전송하면 거부한다. 비밀번호 해시와 토큰 버전은 프로필 응답에 포함하지 않는다.

새 비밀번호는 영문과 숫자를 포함한 10자 이상, UTF-8 기준 72바이트 이내이다. 현재 비밀번호 재사용은 거부한다. 변경 시 토큰 버전을 원자적으로 증가시켜 다른 기기를 포함한 기존 토큰을 무효화한다. 관리자 비밀번호 재설정도 같은 방식으로 기존 토큰을 무효화한다. 변경 성공 후 화면은 로그아웃하고 새 비밀번호로 재로그인을 안내한다. 토큰 버전이 없는 변경 전 JWT도 재로그인이 필요하다.

### 로그인 이력 API

- `GET /api/auth/login-history`: `LOGHIST:read` 권한을 가진 사용자만 자기 회사 이력을 조회한다.
- 관리자 메뉴 **사용자·권한관리 → 로그인 이력**에서 날짜·사용자 ID·성공/실패로 검색하고 페이지를 이동한다.
- API 필터: `from`, `to`, `userId`(정확히 일치), `result=success|failure`, `page`(1부터), `limit`(기본 20, 최대 100).
- 날짜만 주면 한국 시간 기준 시작일 00:00부터 종료일 23:59:59.999까지 조회한다.
- 이력에는 시각·회사·사용자·성공 여부·내부 실패 사유·IP·브라우저 정보만 저장한다. 비밀번호, 토큰, 전체 요청은 저장하지 않는다. 사용자 정보 재조회나 페이지 이동은 로그인 시도로 기록하지 않는다.
- `LOGIN_HISTORY_RETENTION_DAYS` 기본값은 90일이다. 시작 시와 매일 보관기간이 지난 이력을 삭제한다. 0은 자동 삭제를 비활성화한다.
- 직접 실행은 `TRUST_PROXY_HOPS=0`으로 전달 헤더를 신뢰하지 않는다. 현재 Compose는 외부로 직접 노출하지 않는 백엔드 앞의 Nginx 한 단계만 신뢰하도록 `1`로 지정한다. 프록시 경로가 바뀌면 이 설정도 경로에 맞춰 변경한다.

새 지원 권한은 MODULE_ACTIONS에 추가한다. 기존 회사의 역할 권한은 역할 화면에서 배정한다. 초기 관리자 생성 명령은 새 사용자 생성용이며 기존 관리자 비밀번호를 재설정하지 않는다.

### 결재 목록·원문 동기화 API

GET /api/approvals/boxes/:box는 ApprovalQueryDto의 page·limit·searchType·searchVal을 받는다. 기본 20건·최대 100건으로 공통 페이지 계산을 사용하고 items·total·page·limit를 반환한다. 회사·삭제 여부·문서함 참여 조건과 검색은 페이지 제한 전에 DB에서 적용한다. 검색 유형은 approvalId(문서번호)·documentNo(관리번호)·approvalName(제목)·submitterId(작성자)이며 선택한 필드만 검색한다. 검색 시 searchType과 searchVal을 함께 전달하고 %·_는 일반 문자로 처리한다. 정렬은 작성일시와 결재번호 내림차순이다. EXISTS로 결재선 참여·현재 순번을 판단하여 문서 중복 집계를 방지한다. 목록은 approvalId·documentNo·approvalName·submitterId·status·createdAt만 반환하고 본문·결재선은 상세에서 조회한다. 프런트는 검색·문서함 변경 시 1페이지로 이동한다. 목록 인쇄는 제공하지 않고 상세 인쇄는 유지한다.

결재 저장 후 원문 반영 실패는 결재를 되돌리지 않는다. 응답의 sourceSyncWarning에 “결재 처리는 완료되었으나 원문 상태 반영에 실패했습니다. 관리자에게 문의해 주세요.”를 넣고 화면은 결재 상태와 안내를 함께 표시한다. 회사·결재번호·원문·상태·오류 로그를 유지한다. 안내는 해당 처리 응답용이며 DB 오류 이력·재반영 버튼·시스템 복구 기능은 추가하지 않는다.

### 결재선 저장·검증 계약

입력 순서가 `결재 A → 참조 C → 합의 B`여도 서버는 `결재 A(1) → 합의 B(2) → 참조 C(3)`로 정렬한다. 결재·합의끼리의 순서와 참조끼리의 순서는 유지한다. 상신자는 순번 0이다. 참조는 DB에 숫자로 저장하고 화면에만 `—`로 표시한다.

중복 사용자, 상신자 본인, 다른 회사·비활성 사용자를 거부한다. 상신할 때도 활성 사용자를 다시 검증하며 결재·합의가 하나 이상 있어야 한다. 작업허가의 발급자·승인자 입력값은 결재선과 무관하다. 결재·합의·참조는 상신 시 별도 입력하며 원문 제목·본문은 유지한다.

문서·결재선 변경을 트랜잭션으로 처리하고 회사·문서별 PostgreSQL advisory lock으로 상신·수정·승인·반려·취소·삭제 요청을 직렬화한다. 현재 차례의 담당자만 처리할 수 있다. 모든 결재·합의가 완료되면 승인 완료, 반려·부동의면 반려, 상신 취소면 취소로 종결한다. 참조자는 승인 완료 후 열람하며 승인·확인 동작을 요구하지 않는다.

연계 검증과 조회는 결재 트랜잭션의 DB 연결을 공유한다. 원문 상태 동기화는 결재 저장이 커밋된 뒤 수행한다. 같은 문서 잠금 아래 최신 결재 결과를 읽어 오래된 상태가 원문을 덮어쓰지 않게 한다. 원문 동기화 실패 시 결재 결과를 롤백하지 않고 기존 방식으로 오류를 기록한다. 원문 동기화 동안에는 같은 연결의 세션 잠금을 사용하고 완료·실패 시 해제한다. DB는 기존 설치 가이드와 같이 Direct 또는 Session pooler로 연결한다.

### 허가 API·출력 데이터 계약

목록은 SearchPermitDto의 page·limit·searchType·searchVal을 사용한다. 기본 20건·최대 100건으로 회사·삭제·사업장/부서 범위 안에서 문서번호·관리번호·workPermitName만 부분 검색하고 %·_·역슬래시는 일반 문자로 처리한다. 설비번호는 직접 입력하는 참고값으로 검색에서 제외한다. 요약 응답은 시스템 문서번호·관리번호·작업명·신청인·상태만 반환한다. 상세 JSON·템플릿·첨부 연결 정보는 단건 조회에서 제공한다. 프런트는 검색·초기화 시 1페이지로 이동하고 목록 인쇄는 현재 페이지를 대상으로 한다.

발급자·승인자와 전자결재 참여자는 별도다. approvalDraft는 결재선을 자동 구성하지 않고, 결재 생성·수정은 사용자가 입력한 결재선을 보존한다. 작업허가 결재의 원문 제목·본문·첨부 연계는 유지한다. 출력은 연결 결재의 완결 여부를 확인하되 발급자·승인자와 결재자 수·이름을 일치시키지 않는다. 과거 사용자 이름은 회사 조건으로 조회하고 삭제 여부로 숨기지 않는다. 발급자·승인자·첨부 ID는 DB varchar 50자와 DTO를 맞춘다.

허가 유형 7개와 일반 필수 정책, 버전 1 기본 문구 템플릿은 유지한다. 항목 변경 시 permit-template.ts, dto/permit-data.dto.ts, permit-validation.ts, WorkPermitService.approvalDraft와 프런트 PermitPages.tsx·permitPrint.ts를 함께 수정한다. 동적 항목 설정 기능은 추가하지 않는다. 요청서 인쇄의 항목명은 permitDataLabels로 한글 표시한다.

### 작업요청·작업오더 API 계약

두 목록은 page·limit·searchType·searchVal로 공통 서버 페이지네이션(기본 20건·최대 100건)을 사용한다. 회사·삭제·사업장/부서 범위는 `DocumentPolicyService.applyDocumentScope`를 사용하고, 선택한 시스템 문서번호·관리번호·workRequestName/workOrderName·설비번호 필드를 부분 검색한다. %·_·역슬래시는 일반 문자로 처리한다. 문서번호와 관리번호는 각각 별도 열에 표시한다. 작성일시와 시스템 문서번호 내림차순으로 정렬하고 요약 응답에서 본문·비고·상세 배열을 제외한다. 작업오더 목록은 계획 `cost/labor`와 결과 close 여부를 별도 표시한다. 목록 인쇄는 현재 페이지를 대상으로 한다. 계획 선택·관련 문서 조회는 별도 API로 유지한다.

작업오더는 작업의뢰를 선택적으로 참조하며, 참조문서 번호는 사용자가 입력하고 서버가 문서명·존재 여부를 확인한다. 별도의 PLAN/ACTUAL 문서를 만들지 않고 같은 작업오더에서 계획과 실적을 관리한다. 계획 상태가 C가 되면 별도 `work_order_result`에 실적 `content`, 첨부, 합계 `cost/labor`를 임시 저장하고 `closeYn`으로 종결한다. 결과 저장은 부모 작업오더에 `DocumentPolicyService.applyDocumentScope`와 `assertConfirmed`를 적용하며 결과 owner는 검사하지 않는다. 담당자 필드는 `plannerId`이며 시스템 자동 지정하지 않는다.

### 예방점검 API·입력 계약

신규 점검일은 프런트에서 한국 날짜 기준 오늘로 제안하고 사용자가 변경할 수 있다. 저장 시 점검일은 필수이며 백엔드가 실제 날짜를 검사한다. 부분 수정은 점검일을 생략할 수 있으나 null·빈 값으로 지울 수 없고, 점검일이 없는 과거 문서는 상신을 차단한다. 기존 DB의 과거 날짜 값은 자동 보정하지 않는다. 설비번호·점검 유형 DTO는 기존 varchar 50자에 맞춘다.

예방점검 화면의 점검 주기·단위는 선택한 설비 마스터 값을 읽기 전용으로 표시하며 PM 입력·저장 필드로 추가하지 않는다. 상세 점검항목은 `preventive_maintenance_item`으로 관리하고 PK는 `companyId + pmId + itemId`로 한다. 항목·기준값·측정값·단위를 저장하며 createdAt/updatedAt은 항목에 두지 않고 헤더 감사필드만 사용한다. 화면에서 항목 추가·삭제·순서 변경을 제공하고 저장 시 itemId를 생성·보존한다. 고정 주기 단위는 기존 프런트 equipmentForm.ts의 일(DAY)·주(WEEK)·월(MONTH)·년(YEAR) 선택값을 사용하고 별도 상수 파일을 추가하지 않는다. 다음 점검일 제안·사용자 보정 및 완결 시 저장 날짜 반영 정책은 유지한다. 측정 항목의 UNIT 공통코드와 구분한다.

GET /api/preventive-maintenance는 page·limit·searchType·searchVal로 서버 페이지네이션을 수행한다. 기본 20건·최대 100건이며 회사·삭제·사업장/부서 조건 뒤에 선택한 문서번호·관리번호·pmName·설비번호 필드를 검색한다. %·_·역슬래시는 일반 문자로 처리하고 작성일시·문서번호 내림차순으로 정렬한다. 상태·판정·점검일 검색 필터는 제공하지 않는다. items·total·page·limit를 반환하며 목록 요약에서 본문·점검 상세 JSON을 제외하고, 단건 조회는 기존 구조를 유지한다. 목록 인쇄는 현재 페이지를 대상으로 표시한다.

## 13. 문서 범위 적용 구현

일반 업무문서의 범위·상태·작성자 검사는 `common/policy/DocumentPolicyService`가 제공한다. 업무별 판단 기준은 [제품 명세](prod_spec.md)에 두고, 이 절은 공통 정책 서비스의 적용 방식과 모듈 위임 경계만 정의한다. 같은 모듈의 목록·단건·변경 대상 조회는 해당 Service의 scope 적용 내부 조회 함수를 재사용하고, 검색·상태·ID 조건은 `andWhere`로 추가한다. 모듈별 변경 가능 상태와 업무 검증은 각 업무 Service가 소유하며 범용 `assertEditable`은 두지 않는다. 트랜잭션에서 사용하던 EntityManager는 유지한다.

### 적용 대상과 정책 위임

대상은 예방점검, 작업의뢰, 작업오더, 허가요청, 작업허가, 구매요청, 구매발주, 재고전표 8개다. 회사 전체/사업장/부서 범위는 `applyDocumentScope`를 사용하며 하위 부서 재귀는 적용하지 않는다. 관련 작업오더 조회도 작업의뢰 서비스 안에 명시한다.

설비는 회사 및 허용 사업장 기준으로 관리한다. 자재 등 다른 마스터와 조직·사용자·권한·공통코드는 회사 기준이다. 재고 보고서는 회사+허용 사업장 범위를 적용하고 월 잠금은 회사 단위다. 결재·게시판·첨부는 각 모듈의 참여자·작성자·회사 정책을 따른다. 모든 회사별 데이터는 인증된 companyId 조건을 필수로 사용한다. 공통 시스템 정의는 DB 대신 코드 상수에서 제공한다.

### 첨부 접근 경계

첨부는 JWT 로그인 확인 후 프런트가 전달한 attachmentId와 itemNo를 사용한다. 별도의 첨부 업무 권한·작성자 권한·원 호출 모듈의 문서 접근 권한 검사는 추가하지 않는다. 원 호출 모듈 권한 연계는 후속 작업으로 두지 않는다.

회사 기준은 프런트 전송값과 관계없이 인증된 UserContext.companyId다. 생성 시 이 값을 저장하고, 목록·업로드·다운로드·삭제는 회사+첨부 키로 확인한다. 개별 파일은 회사+첨부 키+항목 번호로 조회한다. 다른 회사의 첨부 키로는 접근할 수 없다. 상세 기준은 backend/src/attachments/attachments.controller.ts와 attachments.service.ts에 유지한다.

### 입력·감사 필드 기술 계약

회사별 선택 목록으로 제공한 부서·사용자 등은 저장 시 단순 존재 여부 재검증을 추가하지 않는다. 문서 조회 범위는 회사·사업장·부서의 정확한 일치 조건으로 판단하며 하위 부서 재귀를 사용하지 않는다.

선택 목록은 활성 항목을 제공한다. 다만 삭제된 소속이라도 로그인 사용자에게 남아 있는 값은 신규 화면의 기본값으로 유지한다. 기존 문서의 소속값도 유지하며, 목록에 없다는 이유로 초기화하거나 다른 값으로 교체하지 않는다. 이러한 값 보존과 문서 접근 범위 판정은 구분하고, 활성 부서 트리에 따른 기존 범위 정책은 변경하지 않는다.

감사 필드는 common/entities/audit.entity.ts의 공통 정의를 유지한다. createdBy/updatedBy는 백엔드 사용자 정보, createdAt/updatedAt은 DB·서버 시각으로 설정하며 프런트의 업무 입력값과 구분한다. 페이지네이션은 common/dto/pagination-query.dto.ts, paginated-response.dto.ts, common/utils/pagination.util.ts의 공통 구조와 계산을 유지한다. 날짜·수량 계산 유틸리티도 유지한다.

### 예방점검 API 계약 변경

backend/src/maintenance/preventive-maintenance와 frontend/src/modules/maintenance/preventive-maintenance는 API의 deptId/deptName을 함께 관리한다. 기존 inspectionDeptId/inspectionDeptName은 deptId/deptName으로 이름을 바꿨다. 별도 담당 부서를 중복 저장하지 않는다. 화면 표시명은 점검부서다.

siteId는 작성 시 로그인 사용자의 사업장을 저장하며 API 입력으로 변경하지 않는다. 업무문서의 siteId는 필수 컬럼이며, 사용자 화면에서도 필수 입력·소속값으로 관리한다. User 엔티티의 siteId만 초기 회사 전체 관리자 계정을 위해 nullable 예외를 유지한다. deptId는 선택한 점검부서를 저장하고 부서 범위에도 사용한다. 값이 생략되면 로그인 부서를 기본값으로 사용한다. 목록·상세·수정·삭제·상신 원문 검사는 문서 범위를 적용한다. 내부 결재 결과 동기화는 회사+문서 ID로 처리한다.

모든 모듈의 표시용 기준정보 조회도 회사 조건과 deleteYn=N을 적용한다. 삭제된 부서·사용자·거래처의 이름을 표시하기 위한 예외 조회나 기존 옵션 보완은 제공하지 않는다. 기존 ID와 문서 자체에 저장된 내용은 유지하며, 기준정보가 복구되면 일반 조회로 다시 이름을 표시한다. 부서 트리의 활성 노드 기준은 기존 정책을 유지한다.

## 14. 코드 정리와 테스트 구성

공통화 기준은 여러 모듈에서 같은 의미와 책임으로 반복되는 기능에 한정한다. 공통 기반은 AuditEntity(생성·수정 감사 필드), DocumentPolicyService(문서 범위·상태·작성자 정책), DocumentStatus와 표시명(문서 상태 코드), 공통 페이지 요청·계산, typed search, 날짜·숫자 정규화 유틸리티다. 상태 코드는 `D`(작성 중), `P`(결재 중), `C`(완결), `R`(반려), `X`(취소)로 공통 관리한다. 첨부 연결과 문서번호 발급은 기존 공통 서비스 경계를 재사용한다. 이 범위를 넘어 범용 CRUD/BaseService, 모든 문서의 수정 가능 여부를 판단하는 공통 정책, 업무별 입력·계산 규칙을 합친 공통 엔진은 만들지 않는다. 같은 기능처럼 보여도 검증 기준이나 트랜잭션 경계가 다르면 각 업무 모듈에 둔다.

프런트 공통화는 Button/Input/Select, 검색 폼, 표, 페이지 이동, 감사 표시와 같이 실제 화면에서 반복되는 UI에 한정한다. 단일 화면의 레이아웃·업무 필드·계산은 화면 또는 도메인 모듈에 남긴다. Tailwind CSS를 직접 사용하며, 반복되는 디자인 패턴이 확인될 때만 공통 컴포넌트나 `@apply` 클래스로 올린다. 프런트 API 타입과 백엔드 DTO는 독립적으로 정의하고 개발 테스트에서 계약을 검증한다.

constants에는 수량 2자리·단가 정수 등 기준값만 두고, common/utils에는 날짜·숫자 변환과 검증·페이지 처리만 둔다. Date·Intl·BigInt, 기존 class-validator/class-transformer·TypeORM을 우선 사용하며 새 라이브러리를 추가하지 않는다. common/utils/decimal.util.ts는 숫자 문자열과 배율 적용 정수 변환·자릿수 검사·나눗셈 반올림을 제공한다. 입력 자릿수와 DB·내부 계산 정밀도는 구분한다. 금액·합계·점검일 등 업무 계산은 해당 모듈에 둔다. 재고 평균단가는 inventory/stock/stock-calculation.ts에서 처리하고 구매·입고의 품목금액은 각 서비스가 계산한다. API·DB 숫자 자료형은 유지한다.

날짜 전용 값의 검증은 common/utils/date.util.ts를 사용한다. 작업요청·작업오더·설비·PM·작업허가의 중복 달력 검사는 제거하되 필수 여부·빈 값 처리·점검 주기·허가기간 규칙은 각 업무가 관리한다. 업무 날짜는 API·저장 YYYYMMDD, 화면 YYYY-MM-DD이며 시각은 기존 timestamptz/ISO와 한국 시간 표시를 유지한다. 작업허가의 YYYYMMDD:HH 변환은 해당 모듈에 둔다.

프론트는 shared/lib/format.ts에서 날짜 표시·입력 변환과 한국의 오늘·일시 표시를 제공한다. 구매·재고의 중복 날짜 유틸은 제거하고 구매오더 금액 미리 계산은 purchase-order 내부에 둔다. shared/lib/numeric.ts는 자릿수 표시·입력 검사·배율 변환을 제공하고 재고 컬럼별 표시는 inventory/common/report-format.ts에 둔다. shared/ui/Pagination.tsx는 공통 이전/다음 버튼과 페이지 표시만 담당하며 조회·검색·로딩 상태는 각 화면에 둔다. 로그인 이력 백엔드는 기존 페이지 공통을 사용하되 limit 100 초과 거부 규칙은 유지한다.

주요 구매·재고·보전·결재 Controller와 Service에는 권한과 업무 범위의 검사 위치, 트랜잭션 경계, 참조 원문 확인, 확정·취소 순서 및 후속 동기화 정책을 주석으로 설명한다. 함수 이름을 반복하는 주석보다 정책과 호출 조건을 기록한다.

백엔드 Entity는 개별 파일에서 직접 import하고 각 모듈의 TypeOrmModule.forFeature 배열에 명시적으로 등록한다. 재고의 transactions·stock·monthly-closing도 같은 방식을 사용하며 entities/index.ts와 Object.values 기반 등록은 사용하지 않는다. 프론트의 index.ts/index.tsx는 모듈 공개 API 또는 라우트 구성 용도로 유지한다.

- 재고는 신규 수동 이동입고·수령 창고 재선택 분기를 제거했다. 구매입고만 원문 선택으로 생성하고 타창고 입고는 서버가 생성한 W 전표를 확정한다. /inventory-document/:id 상세는 유지하며 옛 목록·신규 화면 리다이렉트는 제거했다.
- 구매요청/발주의 공용 처리 시절 블록·별칭과 요청 단가 검사 중복을 제거했다. 구매요청은 DTO 경계에서 금액 필드를 거부한다. 거래처·품목 snapshot과 기존 값 보존 정책은 유지한다.
- 보전 화면은 예방점검·작업오더 상세 item API를 사용한다. 작업오더의 공수·자재·비용 화면 입력은 제공하지 않으며 서버의 날짜·작성자·회사 범위·결재 상태 검사는 유지한다.
- 공통코드는 실제 삭제 모델에 맞춰 내부 조회 명칭을 정리했다. 미사용 CODE_GROUP_LIST/isModuleCode/재고 타입 별칭과 전체 Controller 권한 조사 도우미는 제거했다. MODULE_ACTIONS를 실제 권한 원본으로 사용하며 런타임·부트스트랩에서 Controller를 조사하지 않는다.
- 결재 처리 순서·참조 원문 동기화·첨부 연결·게시글/댓글 작성자·부모 행 잠금은 현재 기능이므로 유지한다. 화면과 홈·사이드바는 menuGroups 정의를 직접 공유한다.

| 대상 | 테스트 위치·기준 |
|---|---|
| 구매 | purchase/purchase-request/purchasing.integration.spec.ts: 요청→독립 발주·거래처·품목·목록 |
| 재고 | inventory/transactions/inventory.integration.spec.ts: 해당 잔고 증감·원금액·대기 수령·취소·범위·원자성 |
| 월 마감 | inventory/monthly-closing/monthly-closing.integration.spec.ts: 월 잠금 순서·소급 보호·전표 기반 기초/기간/기말 |
| 권한 | auth/guards/permissions.guard.spec.ts: read+동작 권한의 실제 허용·거부 |
| 공통 DB 준비 | backend/test/support/purchase-inventory.fixture.ts: 임시 PGlite DB·입력 준비. 운영 DB 미사용 |
| 브라우저 | frontend/test의 인증·구매/재고·업무 UI 테스트. support/browser.cjs에서 CDP·대기 공유 |
| 메타데이터 | support/metadata.cjs가 백엔드 MetadataController 원본에서 생성. 복사 JSON·backend/dist 불필요 |
| 초기 실행 | scripts/test-start.py: 모드·명시적 설치 확인·기존 테이블 설치 실패 후 중단·배포 패키지 파일 구성 |

Jest는 src/**/*.spec.ts만 대상으로 하고 미사용 libs/apps/별칭 설정을 두지 않는다. 기존 유효한 보전·결재·게시판·공통코드·회사 격리 테스트는 유지한다. 테스트 fixture의 타입·class spread도 정리했으며 소스·테스트를 함께 TypeScript 검사한다.

2026-11-18 검증 기준: 백엔드 33개 스위트·373개 테스트, 브라우저 3종, 숫자 헬퍼 및 스크립트 7개 테스트 통과. 양쪽 린트는 오류·경고 없이 통과했다. 검증 후 dist·tsbuildinfo·프런트 TypeScript/Vite 캐시를 삭제했으며 DB·실행 서비스·환경파일·의존성·첨부는 변경하지 않았다. 실행 명령과 재빌드는 [설치 가이드](install_guide.md#7-로컬-개발과-검사)를 따른다.

출고 단가 버림 정책 반영 후 관련 4개 스위트·35개 테스트와 구매/재고 브라우저 테스트, 프런트 빌드·양쪽 린트·전체 TypeScript 검사를 통과했다. 적요 기록·전량 출고 잔액·소수 수량 반올림·이동입고와 취소의 원금액 보존을 확인했다.

## 15. 운영 제약과 후속 기술 검토

- 창고 삭제 전 잔고·미수령 이동 확인은 사용자 운영 절차로 관리한다. 서버의 자동 삭제 제한은 적용하지 않는다. 추가 인덱스·실행계획 검토는 보류한다.
- 부서 조회는 재귀 CTE의 UNION으로 중복 탐색을 종료하며, 다단계 순환 저장을 추가 차단하지 않는다. 부서 트리·순환/고아 노드 표시 기능은 아직 없다.
- 첨부 목록은 인증 회사+attachmentId로 조회한다. refId가 null이어도 원문이 attachmentId를 가지고 있으면 조회할 수 있으며 고아 첨부가 다른 문서에 자동 혼입되지는 않는다.
- 업로드 응답만 유실된 경우 실제 등록 여부를 재조회한 뒤 재시도해야 중복 업로드를 피할 수 있다. 문서 저장 후 첨부 refId 연결 실패는 원문을 되돌리지 않으므로 저장 성공 뒤 API가 실패할 수 있다. 원자적 저장 또는 부분 성공 응답 정책은 미결정이다.
- AttachmentManager의 대상 ID 초기화·조회 실패 시 이전 목록이 남을 수 있는 표시 문제는 미수정이다. DB의 첨부 혼입과 구분한다.
- 결재 원문 반영 실패는 로그와 sourceSyncWarning 응답으로 안내한다. 재반영 큐·오류 이력 DB·복구 버튼은 추가하지 않는다.
- 확정 전표 수량·금액과 문서 필드는 취소 후에도 보존한다. 월 스냅샷이 없으므로 재Open·정정하면 과거 기간 보고서도 달라질 수 있다. 과거 출력본 고정 보관은 별도 범위다.
- 고객별 DB는 접속 경계를 분리하지만 같은 PostgreSQL 인스턴스의 자원과 장애는 공유한다. DB 계정은 인스턴스 단위이고 public 등 스키마는 DB 단위다. 운영 계정의 CONNECT·스키마·테이블 권한은 고객별로 설정한다.

## 부록 A. 현행 Entity와 필드

2026-11-18의 `backend/src/**/*.entity.ts` 정의를 기준으로 정리했다. DB 실물 조사 결과가 아니며 설치된 DB 스키마가 자동으로 변경되지는 않는다. 삭제된 Permission·평가·수불·이동 중·월 집계 Entity와 과거 필드명 변경 제안은 포함하지 않는다. 현재 33개 Entity의 직접 선언 컬럼을 기록한다. nullable·길이·numeric 정밀도·기본값은 각 저장 정의를 따른다.

### ApprovalStep / approval_step

소스: [backend/src/approvals/entities/approval-step.entity.ts](../backend/src/approvals/entities/approval-step.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `approvalId` | string | PK; { type: 'varchar', length: 50 } |
| `stepNo` | number | PK; { type: 'integer' } |
| `type` | ApprovalStepType | { type: 'varchar', length: 30 } |
| `userId` | string | { type: 'varchar', length: 50 } |
| `status` | ApprovalStepResult \| null | { type: 'char', length: 1, nullable: true } |
| `comment` | string \| null | { type: 'text', nullable: true } |
| `actedAt` | Date \| null | { type: 'timestamptz', nullable: true } |

### Approval / approval

소스: [backend/src/approvals/entities/approval.entity.ts](../backend/src/approvals/entities/approval.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `approvalId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50, default: '' } |
| `refModule` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `approvalName` | string | { type: 'varchar', length: 200 } |
| `contentJson` | unknown | { type: 'jsonb' } |
| `submitterId` | string | { type: 'varchar', length: 50 } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `submittedAt` | Date \| null | { type: 'timestamptz', nullable: true } |
| `completedAt` | Date \| null | { type: 'timestamptz', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### AttachmentItem / attachment_item

소스: [backend/src/attachments/entities/attachment-item.entity.ts](../backend/src/attachments/entities/attachment-item.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `attachmentId` | string | PK; { type: 'varchar', length: 50 } |
| `itemNo` | number | PK; { type: 'integer' } |
| `originalName` | string | { type: 'varchar', length: 255 } |
| `storageName` | string | { type: 'varchar', length: 255 } |
| `fileExtension` | string \| null | { type: 'varchar', length: 20, nullable: true } |
| `mimeType` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `size` | string | { type: 'bigint' } |
| `checksum` | string \| null | { type: 'varchar', length: 128, nullable: true } |
| `storagePath` | string | { type: 'varchar', length: 500 } |

### Attachment / attachment

소스: [backend/src/attachments/entities/attachment.entity.ts](../backend/src/attachments/entities/attachment.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `attachmentId` | string | PK; { type: 'varchar', length: 50 } |
| `refModule` | string | { type: 'varchar', length: 50 } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### LoginHistory / login_history

소스: [backend/src/auth/entities/login-history.entity.ts](../backend/src/auth/entities/login-history.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `id` | string | PK; { type: 'uuid', default: () => 'gen_random_uuid()' } |
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `userId` | string | { type: 'varchar', length: 50 } |
| `success` | boolean | { type: 'boolean' } |
| `failureReason` | string \| null | { type: 'varchar', length: 40, nullable: true } |
| `ipAddress` | string \| null | { type: 'varchar', length: 64, nullable: true } |
| `userAgent` | string \| null | { type: 'varchar', length: 512, nullable: true } |

### BoardComment / board_comment

소스: [backend/src/boards/entities/board-comment.entity.ts](../backend/src/boards/entities/board-comment.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `boardId` | string | PK; { type: 'varchar', length: 50 } |
| `commentId` | string | PK; { type: 'varchar', length: 36 } |
| `content` | string | { type: 'text' } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### Board / board

소스: [backend/src/boards/entities/board.entity.ts](../backend/src/boards/entities/board.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `boardId` | string | PK; { type: 'varchar', length: 50 } |
| `boardName` | string | { type: 'varchar', length: 200 } |
| `content` | string | { type: 'text' } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### CodeItem / code_item

소스: [backend/src/codes/code-items/entities/code-item.entity.ts](../backend/src/codes/code-items/entities/code-item.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `codeId` | string | PK; { type: 'varchar', length: 50 } |
| `codeItemId` | string | PK; { type: 'varchar', length: 50 } |
| `codeItemName` | string | { type: 'varchar', length: 100 } |
| `sortOrder` | number | { type: 'integer', default: 0 } |

### RolePermission / role_permission

소스: [backend/src/identity/roles/entities/role-permission.entity.ts](../backend/src/identity/roles/entities/role-permission.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `roleId` | string | PK; { type: 'varchar', length: 30 } |
| `permissionId` | string | PK; { type: 'varchar', length: 100 } |

### Role / role

소스: [backend/src/identity/roles/entities/role.entity.ts](../backend/src/identity/roles/entities/role.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `roleId` | string | PK; { type: 'varchar', length: 30 } |
| `roleName` | string | { type: 'varchar', length: 100 } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### User / user

소스: [backend/src/identity/users/entities/user.entity.ts](../backend/src/identity/users/entities/user.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `userId` | string | PK; { type: 'varchar', length: 50 } |
| `passwordHash` | string | { type: 'varchar', length: 255 } |
| `tokenVersion` | number | { type: 'integer', default: 0 } |
| `userName` | string | { type: 'varchar', length: 100 } |
| `email` | string \| null | { type: 'varchar', length: 255, nullable: true } |
| `phoneNumber` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `userTitle` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `position` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `roleId` | string | { type: 'varchar', length: 30 } |
| `siteId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `accessScope` | AccessScope | { type: 'varchar', length: 30 } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### Material / material

소스: [backend/src/inventory/material/entities/material.entity.ts](../backend/src/inventory/material/entities/material.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `materialId` | string | PK; { type: 'varchar', length: 50 } |
| `materialName` | string | { type: 'varchar', length: 150 } |
| `typeCode` | string | { type: 'varchar', length: 50 } |
| `baseUnit` | string | { type: 'varchar', length: 30 } |
| `spec` | string \| null | { type: 'text', nullable: true } |
| `maker` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `model` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### InventoryPeriodLock / inventory_period_lock

소스: [backend/src/inventory/monthly-closing/entities/inventory-period-lock.entity.ts](../backend/src/inventory/monthly-closing/entities/inventory-period-lock.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `yearMonth` | string | PK; { type: 'char', length: 6 } |
| `locked` | boolean | { type: 'boolean', default: false } |

### InventoryControl / inventory_control

InventoryControl은 transactions/entities에서 InventoryModule에 등록한다. StockModule의 잔고 Entity는 StockBalance만 둔다. 회사별 lastSequence를 InventoryService가 확정 시 1씩 증가시킨다. 월 초기화·취소 시 감소·번호 재사용은 하지 않는다. W 입고는 확정 시에만 순번을 받는다. 회사 전체 최신 확정 전표 취소 및 수불장 순서의 기준이다. NumberingService의 회사·모듈·발급월별 문서번호와는 별개다.

소스: [backend/src/inventory/transactions/entities/inventory-control.entity.ts](../backend/src/inventory/transactions/entities/inventory-control.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `lastSequence` | string | { type: 'bigint', default: 0 } |

### StockBalance / stock_balance

소스: [backend/src/inventory/stock/entities/stock-balance.entity.ts](../backend/src/inventory/stock/entities/stock-balance.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `siteId` | string | PK; { type: 'varchar', length: 30 } |
| `warehouseId` | string | PK; { type: 'varchar', length: 30 } |
| `materialId` | string | PK; { type: 'varchar', length: 50 } |
| `quantity` | string | { type: 'numeric', precision: 20, scale: 6, default: 0 } |
| `amount` | string | { type: 'numeric', precision: 20, scale: 0, default: 0 } |

### InventoryDocument / inventory_document

소스: [backend/src/inventory/transactions/entities/inventory-document.entity.ts](../backend/src/inventory/transactions/entities/inventory-document.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `inventoryDocumentId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `inventoryDocumentName` | string | { type: 'varchar', length: 200 } |
| `type` | 'IN' \| 'OUT' \| 'ADJUST' | { type: 'varchar', length: 10 } |
| `kind` | 'GENERAL' \| 'PURCHASE' \| 'TRANSFER' \| null | { type: 'varchar', length: 10, nullable: true } |
| `postingDate` | string | { type: 'char', length: 8 } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `warehouseId` | string | { type: 'varchar', length: 30 } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `toSiteId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `toWarehouseId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `refModule` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `reason` | string \| null | { type: 'text', nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `status` | InventoryStatus | { type: 'char', length: 1, default: 'C' } |
| `confirmedBy` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `confirmedAt` | Date \| null | { type: 'timestamptz', nullable: true } |
| `cancelledBy` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `cancelledAt` | Date \| null | { type: 'timestamptz', nullable: true } |
| `cancelReason` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |
| `postingSequence` | string \| null | { type: 'bigint', nullable: true } |

### InventoryItem / inventory_item

소스: [backend/src/inventory/transactions/entities/inventory-item.entity.ts](../backend/src/inventory/transactions/entities/inventory-item.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `inventoryDocumentId` | string | PK; { type: 'varchar', length: 50 } |
| `itemId` | string | PK; { type: 'varchar', length: 50 } |
| `sortOrder` | number | { type: 'integer' } |
| `materialId` | string | { type: 'varchar', length: 50 } |
| `materialName` | string | { type: 'varchar', length: 150 } |
| `baseUnit` | string | { type: 'varchar', length: 30 } |
| `spec` | string \| null | { type: 'text', nullable: true } |
| `quantity` | string | { type: 'numeric', precision: 20, scale: 6, default: 0 } |
| `unitPrice` | string | { type: 'numeric', precision: 24, scale: 0, default: 0 } |
| `amount` | string | { type: 'numeric', precision: 24, scale: 0, default: 0 } |
| `refItemId` | string \| null | { type: 'varchar', length: 50, nullable: true } |

### Equipment / equipment

소스: [backend/src/maintenance/equipment/entities/equipment.entity.ts](../backend/src/maintenance/equipment/entities/equipment.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `equipmentId` | string | PK; { type: 'varchar', length: 50 } |
| `parentEquipmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `pmTargetYn` | string | { type: 'char', length: 1, default: 'N' } |
| `permitTargetYn` | string | { type: 'char', length: 1, default: 'N' } |
| `legalInspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `legalNextInspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `equipmentName` | string | { type: 'varchar', length: 150 } |
| `typeCode` | string | { type: 'varchar', length: 50 } |
| `location` | string \| null | { type: 'varchar', length: 200, nullable: true } |
| `maker` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `model` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `spec` | string \| null | { type: 'text', nullable: true } |
| `serialNo` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `installDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `deptId` | string | { type: 'varchar', length: 30 } |
| `inspectionPeriod` | number \| null | { type: 'integer', nullable: true } |
| `inspectionUnit` | string \| null | { type: 'varchar', length: 20, nullable: true } |
| `inspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `nextInspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `legalInspectionPeriod` | number \| null | { type: 'integer', nullable: true } |
| `legalInspectionUnit` | string \| null | { type: 'varchar', length: 20, nullable: true } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### PreventiveMaintenance / preventive_maintenance

소스: [backend/src/maintenance/preventive-maintenance/entities/preventive-maintenance.entity.ts](../backend/src/maintenance/preventive-maintenance/entities/preventive-maintenance.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `pmId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `pmName` | string | { type: 'varchar', length: 200 } |
| `equipmentId` | string | { type: 'varchar', length: 50 } |
| `inspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `nextInspectionDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `typeCode` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `result` | 'OK' \| 'NOK' \| null | { type: 'varchar', length: 3, nullable: true } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `inspectorId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `content` | string \| null | { type: 'text', nullable: true } |
| `requesterId` | string | { type: 'varchar', length: 50 } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### WorkOrder / work_order

소스: [backend/src/maintenance/work-order/entities/work-order.entity.ts](../backend/src/maintenance/work-order/entities/work-order.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `workOrderId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `workOrderName` | string | { type: 'varchar', length: 200 } |
| `refModule` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `equipmentId` | string | { type: 'varchar', length: 50 } |
| `workDate` | string | { type: 'char', length: 8 } |
| `typeCode` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `content` | string \| null | { type: 'text', nullable: true } |
| `closeYn` | string | { type: 'char', length: 1, default: 'N' } |
| `requesterId` | string | { type: 'varchar', length: 50 } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### WorkPermitRequest / work_permit_request

소스: [backend/src/maintenance/work-permit-request/entities/work-permit-request.entity.ts](../backend/src/maintenance/work-permit-request/entities/work-permit-request.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `workPermitRequestId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `data` | PermitDataDto | { type: 'jsonb' } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `status` | string | { type: 'char', length: 1, default: 'D' } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### WorkPermit / work_permit

소스: [backend/src/maintenance/work-permit/entities/work-permit.entity.ts](../backend/src/maintenance/work-permit/entities/work-permit.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `workPermitId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `data` | PermitDataDto | { type: 'jsonb' } |
| `refModule` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `permitTypes` | PermitType[] | { type: 'jsonb' } |
| `sections` | PermitSection[] | { type: 'jsonb' } |
| `issuerId` | string | { type: 'varchar', length: 50 } |
| `approverId` | string | { type: 'varchar', length: 50 } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `documentFiles` | DocumentFileDto[] | { type: 'jsonb', default: () => "'[]'::jsonb" } |
| `siteId` | string | { type: 'varchar', length: 30 } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: 'D' } |
| `approvalId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### WorkRequest / work_request

소스: [backend/src/maintenance/work-order-request/entities/work-order-request.entity.ts](../backend/src/maintenance/work-order-request/entities/work-order-request.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `workRequestId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `workRequestName` | string | { type: 'varchar', length: 200 } |
| `equipmentId` | string | { type: 'varchar', length: 50 } |
| `occurredDate` | string | { type: 'char', length: 8 } |
| `content` | string | { type: 'text' } |
| `priorityCode` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `requesterId` | string | { type: 'varchar', length: 50 } |
| `siteId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### NumberSequence / number_sequence

소스: [backend/src/numbering/entities/number-sequence.entity.ts](../backend/src/numbering/entities/number-sequence.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `moduleCode` | string | PK; { type: 'varchar', length: 20 } |
| `yyyymm` | string | PK; { type: 'char', length: 6 } |
| `lastSerial` | number | { type: 'integer', default: 0 } |

### Company / company

소스: [backend/src/organization/companies/entities/company.entity.ts](../backend/src/organization/companies/entities/company.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `companyName` | string | { type: 'varchar', length: 100 } |
| `registrationNumber` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `contactName` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `phoneNumber` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### Department / department

소스: [backend/src/organization/departments/entities/department.entity.ts](../backend/src/organization/departments/entities/department.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `deptId` | string | PK; { type: 'varchar', length: 30 } |
| `deptName` | string | { type: 'varchar', length: 100 } |
| `parentDeptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### Site / site

소스: [backend/src/organization/sites/entities/site.entity.ts](../backend/src/organization/sites/entities/site.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `siteId` | string | PK; { type: 'varchar', length: 30 } |
| `siteName` | string | { type: 'varchar', length: 100 } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### Warehouse / warehouse

소스: [backend/src/organization/warehouses/entities/warehouse.entity.ts](../backend/src/organization/warehouses/entities/warehouse.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `warehouseId` | string | PK; { type: 'varchar', length: 30 } |
| `siteId` | string | PK; { type: 'varchar', length: 30 } |
| `warehouseName` | string | { type: 'varchar', length: 100 } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

### PurchaseOrderItem / purchase_order_item

소스: [backend/src/purchase/purchase-order/entities/purchase-order-item.entity.ts](../backend/src/purchase/purchase-order/entities/purchase-order-item.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `orderId` | string | PK; { type: 'varchar', length: 50 } |
| `itemId` | string | PK; { type: 'varchar', length: 50 } |
| `sortOrder` | number | { type: 'integer' } |
| `materialId` | string | { type: 'varchar', length: 50 } |
| `materialName` | string | { type: 'varchar', length: 150 } |
| `baseUnit` | string | { type: 'varchar', length: 30 } |
| `spec` | string \| null | { type: 'text', nullable: true } |
| `quantity` | string | { type: 'numeric', precision: 20, scale: 6 } |
| `unitPrice` | string \| null | { type: 'numeric', precision: 24, scale: 0, nullable: true } |
| `amount` | string \| null | { type: 'numeric', precision: 24, scale: 0, nullable: true } |

### PurchaseOrder / purchase_order

소스: [backend/src/purchase/purchase-order/entities/purchase-order.entity.ts](../backend/src/purchase/purchase-order/entities/purchase-order.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `orderId` | string | PK; { type: 'varchar', length: 50 } |
| `vendorId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `purchaseOrderName` | string | { type: 'varchar', length: 200 } |
| `typeCode` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `expectedDeliveryDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `content` | string \| null | { type: 'text', nullable: true } |
| `requesterId` | string | { type: 'varchar', length: 50 } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |
| `toSiteId` | string | { type: 'varchar', length: 30 } |
| `siteId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `orderDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `totalAmount` | string | { type: 'numeric', precision: 24, scale: 0, default: 0 } |
| `deliveryLocation` | string \| null | { type: 'varchar', length: 300, nullable: true } |
| `currency` | string | { type: 'varchar', length: 3, default: 'KRW' } |
| `refModule` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `refId` | string \| null | { type: 'varchar', length: 50, nullable: true } |

### PurchaseRequestItem / purchase_request_item

소스: [backend/src/purchase/purchase-request/entities/purchase-request-item.entity.ts](../backend/src/purchase/purchase-request/entities/purchase-request-item.entity.ts)

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `requestId` | string | PK; { type: 'varchar', length: 50 } |
| `itemId` | string | PK; { type: 'varchar', length: 50 } |
| `sortOrder` | number | { type: 'integer' } |
| `materialId` | string | { type: 'varchar', length: 50 } |
| `materialName` | string | { type: 'varchar', length: 150 } |
| `baseUnit` | string | { type: 'varchar', length: 30 } |
| `spec` | string \| null | { type: 'text', nullable: true } |
| `quantity` | string | { type: 'numeric', precision: 20, scale: 6 } |

### PurchaseRequest / purchase_request

소스: [backend/src/purchase/purchase-request/entities/purchase-request.entity.ts](../backend/src/purchase/purchase-request/entities/purchase-request.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `requestId` | string | PK; { type: 'varchar', length: 50 } |
| `documentNo` | string | { type: 'varchar', length: 50 } |
| `purchaseRequestName` | string | { type: 'varchar', length: 200 } |
| `typeCode` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `requiredDate` | string \| null | { type: 'char', length: 8, nullable: true } |
| `content` | string \| null | { type: 'text', nullable: true } |
| `requesterId` | string | { type: 'varchar', length: 50 } |
| `status` | DocumentStatus | { type: 'char', length: 1, default: DocumentStatus.DRAFT } |
| `attachmentId` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |
| `siteId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `deptId` | string \| null | { type: 'varchar', length: 30, nullable: true } |
| `requestDate` | string \| null | { type: 'char', length: 8, nullable: true } |

### Vendor / vendor

소스: [backend/src/purchase/vendor/entities/vendor.entity.ts](../backend/src/purchase/vendor/entities/vendor.entity.ts)

공통 감사필드 `createdBy`, `createdAt`, `updatedBy`, `updatedAt`을 상속한다.

| 필드 | TypeScript 타입 | 저장 정의 |
|---|---|---|
| `companyId` | string | PK; { type: 'varchar', length: 30 } |
| `vendorId` | string | PK; { type: 'varchar', length: 50 } |
| `vendorName` | string | { type: 'varchar', length: 150 } |
| `registrationNumber` | string \| null | { type: 'varchar', length: 50, nullable: true } |
| `representativeName` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `contactName` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `phoneNumber` | string \| null | { type: 'varchar', length: 100, nullable: true } |
| `email` | string \| null | { type: 'varchar', length: 200, nullable: true } |
| `address` | string \| null | { type: 'varchar', length: 300, nullable: true } |
| `note` | string \| null | { type: 'text', nullable: true } |
| `deleteYn` | string | { type: 'char', length: 1, default: 'N' } |

## 부록 B. 공통 감사필드와 JSON 상세

### AuditEntity

| 필드 | 타입 | 의미 |
|---|---|---|
| createdBy | string | 생성 사용자 |
| createdAt | Date | 생성 시각 |
| updatedBy | string \| null | 최종 수정 사용자 |
| updatedAt | Date \| null | 최종 수정 시각 |

### InspectionItem

소스: [backend/src/maintenance/preventive-maintenance/entities/preventive-maintenance.entity.ts](../backend/src/maintenance/preventive-maintenance/entities/preventive-maintenance.entity.ts)

| 필드 | 타입 |
|---|---|
| `inspectionItem` | string |
| `standardValue` | string |
| `inspectionValue` | string |
| `unit` | string |

### LaborItem

소스: [backend/src/maintenance/work-order/entities/work-order.entity.ts](../backend/src/maintenance/work-order/entities/work-order.entity.ts)

| 필드 | 타입 |
|---|---|
| `workerName` | string |
| `content` | string |
| `hours` | number |

### MaterialItem

소스: [backend/src/maintenance/work-order/entities/work-order.entity.ts](../backend/src/maintenance/work-order/entities/work-order.entity.ts)

| 필드 | 타입 |
|---|---|
| `materialName` | string |
| `spec` | string |
| `quantity` | number |
| `unit` | string |
| `unitPrice` | number |
| `amount` | number |

### CostItem

소스: [backend/src/maintenance/work-order/entities/work-order.entity.ts](../backend/src/maintenance/work-order/entities/work-order.entity.ts)

| 필드 | 타입 |
|---|---|
| `costName` | string |
| `amount` | number |
| `note` | string |

### PermitDataDto

소스: [backend/src/maintenance/work-permit/dto/permit-data.dto.ts](../backend/src/maintenance/work-permit/dto/permit-data.dto.ts)

| 필드 | 타입 |
|---|---|
| `workPermitName` | string |
| `applicationDate` | string |
| `applicantType` | string |
| `applicantName` | string |
| `organization` | string |
| `phoneNumber?` | string |
| `workType` | string |
| `location` | string |
| `equipmentNo?` | string |
| `equipmentName?` | string |
| `startTime` | string |
| `endTime` | string |
| `summary` | string |

### PermitSectionDto

소스: [backend/src/maintenance/work-permit/dto/permit-data.dto.ts](../backend/src/maintenance/work-permit/dto/permit-data.dto.ts)

| 필드 | 타입 |
|---|---|
| `type` | PermitType |
| `templateVersion` | number |
| `safetyRequirements` | string |
| `specialRequirements` | string |
| `safetyReviewOpinion` | string |

### DocumentFileDto

소스: [backend/src/maintenance/work-permit/dto/permit-data.dto.ts](../backend/src/maintenance/work-permit/dto/permit-data.dto.ts)

| 필드 | 타입 |
|---|---|
| `requirementId` | string |
| `attachmentId` | string |
| `itemNo` | number |

### SaveWorkPermitDto

소스: [backend/src/maintenance/work-permit/dto/permit-data.dto.ts](../backend/src/maintenance/work-permit/dto/permit-data.dto.ts)

| 필드 | 타입 |
|---|---|
| `documentNo?` | string |
| `data` | PermitDataDto |
| `refModule?` | string \| null |
| `refId?` | string \| null |
| `permitTypes` | PermitType[] |
| `sections` | PermitSectionDto[] |
| `issuerId` | string |
| `approverId` | string |
| `attachmentId?` | string \| null |
| `documentFiles` | DocumentFileDto[] |

### PermitSection

소스: [backend/src/maintenance/work-permit/permit-template.ts](../backend/src/maintenance/work-permit/permit-template.ts)

| 필드 | 타입 |
|---|---|
| `type` | PermitType |
| `templateVersion` | number |
| `safetyRequirements` | string |
| `specialRequirements` | string |
| `safetyReviewOpinion` | string |

공통 헬퍼 분리 반영 검증: 백엔드 전체 34개 스위트·379개 테스트와 추가 날짜 테스트 3개를 통과했다. 작업오더 숫자 변환 변경 후 관련 23개 테스트를 재확인했다. 프론트 날짜·숫자 검사, 브라우저 3종, 프론트 빌드, 양쪽 타입·린트 검사도 통과했다. 페이지 표시 기준은 공통 컴포넌트의 `현재 / 전체 페이지`로 통일했다.
