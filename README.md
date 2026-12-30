# 도와드림 프론트엔드

노원구 어르신용 병원 찾기 웹앱 「도와드림」의 화면입니다. React + Vite + TypeScript로 만들고 Firebase Hosting에 올립니다(https://dowadream-makers.web.app).
화면은 **최종 디자인 시안(v10, 피그마와 같은 18장)을 그대로** 옮겼습니다.

## 실행

Node.js 20 이상이 필요합니다.

```bash
npm install
cp .env.example .env.local   # 백엔드 주소 (기본 http://localhost:8080)
npm run dev                  # http://localhost:5173
```

백엔드([dowadream-BE](https://github.com/dowadream-makers/dowadream-BE))를 함께 켜야 병원·증상이 나옵니다.

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`) |
| `npm run lint` | 코드 검사 (oxlint) |
| `npm test` | 계산·검색·저장 함수 테스트 (`src/lib/*.test.ts`) |

## API 연동

**API 규약과 화면별 연동 방법은 백엔드 저장소 문서를 따릅니다.**

- [API 공통 규약](https://github.com/dowadream-makers/dowadream-BE/blob/main/docs/api-conventions.md)
- [API 명세](https://github.com/dowadream-makers/dowadream-BE/blob/main/docs/api-spec.md)
- [프론트 연동 가이드](https://github.com/dowadream-makers/dowadream-BE/blob/main/docs/fe-integration.md) ← 화면별로 어떤 API를 부르는지, 타입, 브라우저 저장 키

## 폴더 구조

```
public/icons.svg      시안의 아이콘 전체 (<Icon name="star" /> 로 사용)
src/
├ main.tsx            앱 시작 (React Query, 라우터)
├ App.tsx             주소 → 화면 연결
├ styles/design.css   시안 CSS 그대로 + 실제 화면용 조금
├ api/                백엔드 호출. 공통 요청·오류 처리는 client.ts 한 곳, 나머지는 기능별 파일
├ lib/                화면 없는 코드: 브라우저 저장(storage), 위치(location), 버튼 동작(useAction), 표시 형식(format), 문서·상담 기록 읽기 등
├ components/         두 화면 이상에서 쓰는 것: Screen·AppBar·TabBar, 병원 카드, 대기 표시, 시트·모달
└ pages/              화면 (파일 위 주석에 시안 번호). 파일 하나로 끝나는 화면은 바로 아래에
  ├ help/             생활 도움: 어르신·학생 화면, 신청 단계, 활동 확인서
  ├ document/         문서 쉽게 보기: 고르기, 읽는 중, 결과, 약 확인
  ├ admin/            운영자 페이지: 탭 하나에 파일 하나
  └ hospital-admin/   병원 전용 관리 페이지: 카드 하나에 파일 하나
```

## 화면 (최종 시안 번호)

| 주소 | 시안 | 메모 |
|---|---|---|
| `/` | 01 홈, 02 지역 변경 | 지역은 브라우저에만 저장 |
| `/symptom` | 03 증상 선택, 04 더 보기, 05 확인 경고 | 증상은 `GET /api/symptoms` |
| `/hospitals` | 06 병원 목록, 07 관심 병원(`?tab=fav`) | 홈 "병원 이름으로 찾기"는 `?search=1` (검색칸 표시) |
| `/hospitals/:id` | 08 병원 정보, 09 전화 연결, 10 길찾기 | 길찾기는 카카오맵으로 넘김 |
| `/emergency` | 11 119 안내, 12 연락 안내(시연) | |
| `/my` | 13 내 정보, 15 로그인 후 | |
| `/login` | 14 로그인 | 아이디·비밀번호 로그인, 아이디 찾기·비밀번호 찾기·회원가입 링크, 구글·카카오·네이버 간편 로그인 (서버에 키가 있는 회사 버튼만 표시) |
| `/signup` | 회원가입 | 아이디·비밀번호·이메일 (가입하면 바로 로그인) |
| `/find-id`, `/find-password` | 아이디·비밀번호 찾기 | 가입 이메일로 받은 6자리 인증번호 |
| `/login/callback` | | 로그인 후 토큰 받기 (주소 `#token=`) |
| `/document` | 16 | 서버에 로컬 AI가 켜져 있으면 사진을 AI가 읽고, 아니거나 실패하면 휴대폰 안에서 읽음(tesseract.js, PDF는 항상). 쉬운 말 풀이·날짜·금액·전화·할 일 정리, 약 이름 확인, 소리로 듣기 (백엔드 docs/document-ai.md) |
| `/help` | 17 | 어르신은 도움 신청, 학생은 신청 받기 (로그인 필요) |
| `/help/certificate` | | 학생 봉사 활동 확인서 |
| `/terms`, `/about` | | 이용약관, 서비스 안내 |
| `/admin` | | 운영자 페이지 (운영자 계정으로 로그인) |
| `/hospital` | | 병원 전용 관리 페이지 (병원 계정으로 로그인) |

시안과 다르게 한 곳:
- 병원 이름 찾기용 검색칸(06)과, 불러오는 중·빈 목록·대기 정보 없음 문구는 시안에 없어서 시안의 `.field`, `.badge.b-none` 모양으로 추가했습니다.
- 10 길찾기의 대중교통 시간은 무료 API가 없어 표시하지 않습니다. 걷는 시간은 거리로 계산합니다.
- "Aa 글자 크게"는 시안이 px 단위라 화면 전체를 1.3배로 키웁니다. 좁은 폰에선 일부 버튼 글자가 두 줄이 됩니다.
- 12/24: 팔레트·모양은 그대로 두고 상태 화면을 맞췄습니다. 불러오는 중은 `LoadingState`, 실패는 `ErrorState`(다시 시도), 되묻는 창은 `ConfirmModal`, 시트·모달은 `Overlay`(뒤 화면 고정, Esc, 초점)를 씁니다.
- 다녀온 병원(15)은 시안의 "준비 중" 상태 그대로입니다.

## 화면을 고칠 때

1. 시안 HTML(프로젝트 공유 폴더 `ux-v9/dowadream-final-screens.html`)에서 해당 화면의 마크업을 찾습니다.
2. 같은 클래스(`btn btn-pink`, `h-card`, `wait`…)를 쓰고, 색은 `var(--pink)` 같은 변수만 씁니다.
3. 새 아이콘이 필요하면 `public/icons.svg`에 `<symbol id="...">`를 추가합니다.

## 배포 (Firebase Hosting)

- 설정 파일: `firebase.json`(출력 폴더 `dist`, 모든 주소를 `index.html`로 돌려서 `/hospitals/1`로 바로 들어와도 화면이 뜸), `.firebaserc`(Firebase 프로젝트 `dowadream-makers`).
- main에 push하면 `.github/workflows/deploy.yml`이 `VITE_API_BASE_URL=https://dowadream-api.stdiodh.cloud`로 빌드해서 Firebase Hosting에 올립니다. 저장소 Secrets의 `FIREBASE_SERVICE_ACCOUNT`(서비스 계정 키 JSON)를 씁니다.
- 서버의 `CORS_ALLOWED_ORIGINS`에 `https://dowadream-makers.web.app`이 들어 있어야 API를 부를 수 있습니다.
