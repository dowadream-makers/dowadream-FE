# 병원 전용 관리 페이지(/hospital) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 병원 직원이 `/hospital`에서 앱 표시값 확인·잠깐 덮어쓰기, 장치 관리, 한 분 진료 시간 맞추기를 하게 한다.

**Architecture:** BE는 기존 admin 패키지(운영자 토큰·`checkHospital`)에 병원 페이지·장치 관리 API를 붙이고, `WaitingCalculator`에 덮어쓰기를 더한다. FE는 새 `HospitalPage`와 파일 계산 순수 함수(`consultCalc.ts`)를 만든다. 파일 내용은 브라우저 밖으로 안 나간다.

**Tech Stack:** Spring Boot 4.1 + Kotlin + Flyway + JUnit / React 19 + Vite + TanStack Query, 파일 읽기는 SheetJS(cdn.sheetjs.com 판, npm 0.18.5는 알려진 취약점 있어 안 씀).

**Spec:** `docs/superpowers/specs/2026-12-18-hospital-page-design.md`

## Global Constraints

- 팔레트 색 바꾸지 않음. 기존 클래스(`card`, `btn`, `pill`, `FormField`) 재사용.
- 파일 내용은 서버로 보내지 않음. 서버로 가는 건 `avgConsultMin`과 `basis`뿐.
- 덮어쓰기: 분 5~180(5단위), 유지 30/60/120분, 지나면 저절로 풀림.
- 보정값 0.5~1.5, 버튼 한 번에 ±0.1.
- 진료 분 1~60.
- 장치 ID `h{병원id}-{순번}`, 키 32자 무작위, DB엔 SHA-256만.
- 시연 모드 변경은 전체 관리자만.
- 새 API는 Swagger "운영자" 태그, 한국어 `@Operation`.
- 커밋 작성자 CDH1126 <donghuyn1126@gmail.com>.

## Review Focus

1. 덮어쓰기가 만료된 뒤 조회 → 계산값으로 돌아와야 함 (Task 1 테스트).
2. 장치 두 대 중 한 대가 꺼짐 → 켜진 장치만 더함 (Task 2 테스트).
3. 병원 계정이 다른 병원 장치 ID로 이름 바꾸기·키·삭제 → 403 (Task 4, 장치의 hospitalId로 `checkHospital`).
4. 엑셀 시각 칸이 일련번호(0.39)·"09:30"·"2026-11-01 09:30" 섞임, 0분 이하·3시간 넘는 줄 → 빼고 개수 보고 (Task 6 테스트).
5. 인원 정보 없이 덮어쓰기만 있음 → 앱 카드가 깨지지 않고 "약 N분 (병원 안내)" (Task 7).

---

### Task 1 (BE): 덮어쓰기 계산

**Files:** Modify `waiting/WaitingCalculator.kt`, `waiting/WaitingStatus.kt`, `admin/AdminService.kt`, `hospital/HospitalService.kt`; Test `waiting/WaitingCalculatorTest.kt`

**Interfaces — Produces:** `WaitingSource.HOSPITAL`; `WaitingInfo.people: Int?`; `calculate(..., overrideMinutes: Int? = null, overrideUntil: Instant? = null)`; `levelOfMinutes(min: Int): CrowdLevel` (≤10 여유, ≤25 보통, ≤45 혼잡, 그 위 포화).

- [ ] 테스트: `override alive uses minutes and HOSPITAL source`, `override expired falls back`, `override without people gives null people`, `override keeps fresh admin people`.
- [ ] 실패 확인 → 구현 → `./gradlew test --tests 'kr.dowadream.waiting.*'` 통과 → 커밋.

### Task 2 (BE): 장치 여러 대 더하기

**Files:** Modify `device/Device.kt`(쿼리), `device/DeviceService.kt`; Test `device/DeviceSensorWaitingTest.kt`

**Interfaces — Produces:** `DeviceService.combine(perDeviceAvg: List<Double>, waitingFactor: Double): Int` = round(sum × factor). `DeviceReportRepository.averageByDeviceSince(hospitalId, since)` → 장치별 평균(최근 3분에 보고 있는 장치만).

- [ ] 테스트: `combine sums devices then applies factor` ([1.5, 2.0], 0.8 → 3), `combine empty is 0`.
- [ ] NORMAL 모드 보고 때 병원 전체 켜진 장치 평균 합으로 `sensorWaiting` 저장. DEMO는 그대로.
- [ ] 통과 → 커밋.

### Task 3 (BE): 병원 페이지 API · 마이그레이션

**Files:** Create `db/migration/V14__hospital_page.sql`, `admin/HospitalPageController.kt`(DTO 포함); Modify `hospital/Hospital.kt`, `waiting/WaitingStatus.kt`, `admin/AdminService.kt`, `admin/AdminController.kt`(consult-minutes에 basis)

V14: `waiting_status.override_minutes INT`, `override_until TIMESTAMPTZ`; `hospital.consult_basis_method TEXT`, `consult_basis_count INT`, `consult_basis_from DATE`, `consult_basis_to DATE`, `consult_updated_at TIMESTAMPTZ`.

**Interfaces — Produces (JSON):**
- `GET /api/admin/hospitals/{id}/page` → `HospitalPageResponse { hospital: AdminHospitalResponse, overrideMinutes, overrideUntil, waitingFactor, consultBasis: {method,count,from,to,updatedAt}|null, devices: DeviceAdminView[], isSuper }`
- `DeviceAdminView { id, roomName, mode, online, lastSeenAt, lastWaiting, fwVersion, lastRssi }`
- `PUT …/override` `{minutes: Int?, holdMinutes: 30|60|120}` → `HospitalPageResponse`
- `PUT …/waiting-factor` `{waitingFactor}` → `HospitalPageResponse`
- `PUT …/consult-minutes` 기존 본문 + `basis?: {method: MANUAL|DAILY|FILE, count?, from?, to?}`

- [ ] 검증 값(범위) 어노테이션, `checkHospital`. 빌드·전체 테스트 통과 → 커밋.

### Task 4 (BE): 장치 관리 API

**Files:** Create `admin/AdminDeviceService.kt`; Modify `admin/HospitalPageController.kt`; Test `admin/DeviceKeysTest.kt`

**Interfaces — Produces:** `POST /api/admin/hospitals/{id}/devices {roomName}` → `{device: DeviceAdminView, key}`; `PUT /api/admin/devices/{deviceId} {roomName}`; `POST /api/admin/devices/{deviceId}/key` → `{key}`; `DELETE /api/admin/devices/{deviceId}`; `PUT /api/admin/devices/{deviceId}/mode {mode}`(super). `DeviceKeys.newKey(): String`(32자 영숫자, SecureRandom), `DeviceKeys.nextId(hospitalId, existing: List<String>): String`.

- [ ] 테스트: `newKey is 32 alnum and differs`, `nextId picks max+1` (["h5-1","h5-3"] → "h5-4"), `nextId first is 1`.
- [ ] 장치 API는 장치의 hospitalId로 `checkHospital`. 삭제는 보고 기록도 지움. 통과 → 커밋.
- [ ] `docs/admin.md` 병원 페이지 절, `docs/api-spec.md` 갱신 → 커밋.

### Task 5 (FE): API 타입 · 앱 표시

**Files:** Modify `src/api/admin.ts`, `src/api/types.ts`, `src/components/Waiting.tsx`, `src/pages/HospitalDetailPage.tsx`, `src/pages/AdminPage.tsx`(people null 대응)

- [ ] `Waiting.people: number | null`, `source` 에 `'HOSPITAL'`. people null이면 사람 아이콘 없이 "약 N분 (병원 안내)".
- [ ] Task 3·4 API 함수와 타입 추가. `npm run build` 통과 → 커밋.

### Task 6 (FE): 진료 분 계산 함수

**Files:** Create `src/lib/consultCalc.ts`, `src/lib/consultCalc.test.ts`; Modify `package.json`(`"test": "node --test --experimental-strip-types src/lib/*.test.ts"`)

**Interfaces — Produces:** `parseTime(v: unknown): number | null`(하루 중 분, 엑셀 일련번호·"HH:MM"·날짜+시각), `guessColumns(headers: string[]): ColumnMap`, `computeFromRows(rows: unknown[][], map: ColumnMap, doctors: number): ConsultResult { avgConsultMin, count, skipped, from, to, actualWaitMin }`, `fromDaily(patients, minutes, doctors): number`.

- [ ] 테스트: 시작·끝 있으면 평균(9:00–9:06, 9:10–9:18 → 7), 시작만이면 날짜별 공식, 접수 있으면 actualWaitMin, 0분·200분 줄 skipped, 일련번호 0.375 → 540, `fromDaily(80, 480, 1)` → 6.
- [ ] 통과 → 커밋.

### Task 7 (FE): /hospital 화면

**Files:** Create `src/pages/HospitalPage.tsx`; Modify `src/App.tsx`, `src/pages/AdminPage.tsx`, `src/index.css`(필요한 배치만), `package.json`(SheetJS)

- [ ] 로그인(문구 "병원 계정으로 로그인해요", `KEYS.adminToken`), 전체 관리자면 병원 고르기·`?id=`.
- [ ] ① 표시·직원 인원·덮어쓰기, ② 장치(등록 시 키 한 번 + 보드 설정 안내, 이름·키·빼기, 보정 버튼, super면 시연 스위치), ③ 진료 분(숫자/하루 기록/파일 → 칸 고르기 → 확인 → 적용, 칸 배치 localStorage).
- [ ] `/admin`: 병원 계정 → `/hospital`로, 병원 줄에 "병원 페이지 열기".
- [ ] 로컬 BE+FE로 병원 계정·전체 관리자 화면 확인, 사진 `docs/screenshots/` → 커밋.

### Task 8: 올리기

- [ ] FE·BE Issue + PR(Assignee CDH1126, label enhancement, 리뷰어 없음), 검사 통과 확인 후 병합, 운영(FE 배포·맥미니 자동 배포) 반영 확인.
