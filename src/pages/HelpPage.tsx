import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import {
  acceptHelpRequest,
  cancelHelpRequest,
  createHelpRequest,
  CREDIT_NAMES,
  doneHelpRequest,
  fetchHelpProfile,
  fetchMyActivities,
  fetchMyHelpRequests,
  fetchOpenHelpRequests,
  giveUpHelpRequest,
  meetText,
  reportHelp,
  saveHelpProfile,
  SCHOOL_LEVELS,
  STATUS_NAMES,
  type HelperStatus,
  type HelpKind,
  type HelpRequest,
  type HelpRole,
  type ReportReason,
  type SchoolLevel,
} from '../api/help'
import { useHospitals } from '../api/hospitals'
import Icon from '../components/Icon'
import VoiceButton from '../components/VoiceButton'
import { ConfirmModal, Modal } from '../components/Overlay'
import { AppBar, ErrorState, FontButton, LoadingState, Screen } from '../components/Screen'
import { formatDistance, mobileOS, naverRouteUrl, naverWebRouteUrl } from '../lib/format'
import { DEFAULT_COORDS, useLocation } from '../lib/location'
import { useFavorites, useLogin } from '../lib/storage'

const KINDS: { kind: HelpKind; icon: string; label: string }[] = [
  { kind: 'HOSPITAL', icon: 'hosp', label: '병원 동행' },
  { kind: 'PAPER', icon: 'doc', label: '서류 발급' },
  { kind: 'PHONE', icon: 'mobile', label: '휴대폰 사용' },
  { kind: 'OTHER', icon: 'hands', label: '다른 도움' },
]

/**
 * 17 생활 도움 요청 → 학생 봉사 연결 (12/7 회의).
 * 어르신은 시간·장소를 정해 요청하고, 가까운 학생이 수락한다. 학생은 확인된 활동으로 확인서를 받는다.
 * 로그인 전에도 화면은 보이고(시연), 시작하려면 로그인.
 */
export default function HelpPage() {
  const { info, logout } = useLogin()
  const [changing, setChanging] = useState(false)
  const token = info?.token ?? ''
  const profile = useQuery({
    queryKey: ['help', 'profile', token],
    queryFn: () => fetchHelpProfile(token),
    enabled: !!info,
    retry: false,
  })

  const expired = profile.error instanceof ApiError && profile.error.status === 401
  useEffect(() => {
    if (expired && info) logout() // 로그인이 만료됐으면 로그인 전 화면으로
  }, [expired, info, logout])

  if (!info)
    return (
      <Shell>
        <Guest />
      </Shell>
    )
  if (profile.isPending)
    return (
      <Shell>
        <LoadingState />
      </Shell>
    )
  if (profile.isError)
    return (
      <Shell>
        <ErrorState message={errorMessage(profile.error)} onRetry={() => void profile.refetch()} />
      </Shell>
    )

  const role = profile.data.role
  if (!role || changing) {
    return (
      <Shell>
        <RoleChoose
          token={token}
          current={profile.data}
          initial={role === 'ELDER' ? 'STUDENT' : role === 'STUDENT' ? 'ELDER' : null}
          onDone={() => {
            setChanging(false)
            profile.refetch()
          }}
        />
      </Shell>
    )
  }
  return (
    <Shell>
      {role === 'ELDER' ? (
        <ElderView token={token} footer={<ChangeRole label="학생 봉사자로 바꾸기" onClick={() => setChanging(true)} />} />
      ) : (
        <>
          <StudentView
            token={token}
            schoolLevel={profile.data.schoolLevel ?? 'UNIV'}
            helperStatus={profile.data.helperStatus ?? 'PENDING'}
            onRecheck={() => void profile.refetch()}
          />
          <ChangeRole label="도움 받는 쪽으로 바꾸기" onClick={() => setChanging(true)} />
        </>
      )}
    </Shell>
  )
}

function ChangeRole({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="btn btn-ghost" style={{ marginTop: 8 }} onClick={onClick}>
      {label}
    </button>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <AppBar title="생활 도움" back right={<FontButton />} />
      <div className="content">{children}</div>
    </Screen>
  )
}

/** 로그인 전: 어떻게 돌아가는지 보여 주고 로그인으로 */
function Guest() {
  const navigate = useNavigate()
  return (
    <>
      <Intro />
      <div className="help-two">
        <div className="card">
          <b>도움이 필요하신 분</b>
          <p className="note">병원 동행, 서류 발급, 휴대폰 사용. 날짜·시간과 만날 곳을 정해 요청하세요.</p>
        </div>
        <div className="card">
          <b>학생 봉사자</b>
          <p className="note">가까운 어르신을 도와드리고, 확인된 활동은 봉사·비교과 확인서로 받아요.</p>
        </div>
      </div>
      <button className="btn btn-pink" style={{ marginTop: 16 }} onClick={() => navigate('/login', { state: { from: '/help' } })}>
        로그인하고 시작하기
      </button>
    </>
  )
}

function Intro() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
      <Icon name="help-ill" size={62} />
      <div>
        <h2 style={{ fontSize: 23, fontWeight: 900, lineHeight: 1.3 }}>가까운 학생이 도와드려요</h2>
        <p className="muted" style={{ fontSize: 16, fontWeight: 600 }}>
          어르신이 요청하면 운영자가 확인한 학생 봉사자가 찾아가요.
        </p>
      </div>
    </div>
  )
}

// ── 역할 고르기 ──

function RoleChoose({
  token,
  current,
  initial,
  onDone,
}: {
  token: string
  /** 처음 골라 둘 역할. 바꾸러 왔으면 바꾸려는 쪽 */
  initial: HelpRole | null
  current: { role: HelpRole | null; schoolName: string | null; schoolLevel: SchoolLevel | null }
  onDone: () => void
}) {
  const [role, setRole] = useState<HelpRole | null>(initial)
  const [schoolName, setSchoolName] = useState(current.schoolName ?? '')
  const [level, setLevel] = useState<SchoolLevel>(current.schoolLevel ?? 'UNIV')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!role) return
    setBusy(true)
    setError(null)
    try {
      await saveHelpProfile(token, role === 'STUDENT' ? { role, schoolName: schoolName.trim(), schoolLevel: level } : { role })
      onDone()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Intro />
      <h3 className="sec-h">어떻게 쓰실 건가요?</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button className={`help-role${role === 'ELDER' ? ' on' : ''}`} onClick={() => setRole('ELDER')} aria-pressed={role === 'ELDER'}>
          <Icon name="person" size={36} />
          <span>
            <b>도움이 필요해요</b>
            <small>어르신 · 보호자</small>
          </span>
        </button>
        <button
          className={`help-role${role === 'STUDENT' ? ' on' : ''}`}
          onClick={() => setRole('STUDENT')}
          aria-pressed={role === 'STUDENT'}
        >
          <Icon name="hands" size={36} />
          <span>
            <b>학생 봉사자예요</b>
            <small>중·고등학생 봉사시간, 대학생 비교과</small>
          </span>
        </button>
      </div>
      {role === 'STUDENT' && (
        <div className="card" style={{ marginTop: 14 }}>
          <label className="form-label" htmlFor="school">
            학교 이름
          </label>
          <div className="field">
            <input
              id="school"
              value={schoolName}
              maxLength={40}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="예) 인덕대학교"
            />
          </div>
          <div className="form-label" style={{ marginTop: 14 }}>
            학교 급
          </div>
          <div className="seg help-seg3">
            {(Object.keys(SCHOOL_LEVELS) as SchoolLevel[]).map((l) => (
              <button key={l} className={level === l ? 'on' : ''} onClick={() => setLevel(l)} aria-pressed={level === l}>
                {SCHOOL_LEVELS[l]}
              </button>
            ))}
          </div>
          <p className="form-hint">운영자가 확인한 뒤에 도울 수 있어요. 학교를 바꾸면 다시 확인해요.</p>
        </div>
      )}
      {error && <div className="form-err" role="alert">{error}</div>}
      <button
        className="btn btn-pink"
        style={{ marginTop: 16 }}
        disabled={!role || busy || (role === 'STUDENT' && !schoolName.trim())}
        onClick={save}
      >
        {busy ? '저장하는 중…' : '시작하기'}
      </button>
    </>
  )
}

// ── 어르신 ──
// 12/8 사용자: 어르신이 글자를 칠 수 있다고 생각하면 안 됨 → 만날 곳·필요한 도움은 누르기만 하면 되게, 글자는 말로도 입력

/** 노원구 지하철역 (만날 곳 보기) */
const STATIONS = [
  '노원역',
  '상계역',
  '중계역',
  '하계역',
  '공릉역',
  '태릉입구역',
  '월계역',
  '광운대역',
  '석계역',
  '마들역',
  '수락산역',
  '불암산역',
  '화랑대역',
]

/** 도움 종류별로 고를 수 있는 문장 (여러 개 고를 수 있음) */
const MEMO_CHOICES: Record<HelpKind, string[]> = {
  HOSPITAL: ['진료 접수를 도와주세요', '진료실까지 같이 가 주세요', '약국에서 약 받는 것까지 도와주세요', '끝나고 집까지 같이 와 주세요'],
  PAPER: ['주민센터에서 서류 떼는 걸 도와주세요', '무인 발급기 쓰는 법을 알려 주세요', '신청서 쓰는 걸 도와주세요'],
  PHONE: [
    '사진 보내는 법을 알려 주세요',
    '카카오톡 쓰는 법을 알려 주세요',
    '병원 예약 앱 쓰는 법을 알려 주세요',
    '글자를 크게 하는 법을 알려 주세요',
  ],
  OTHER: ['장 보는 걸 도와주세요', '무거운 짐을 옮겨 주세요', '은행·우체국에 같이 가 주세요'],
}
const MEMO_COMMON = ['걸음이 불편해요. 천천히 가 주세요', '귀가 잘 안 들려요. 크게 말해 주세요']

/** 만날 곳 고르기: here(지금 계신 곳), station, hospital(관심 병원 앞), center(주민센터), custom(직접·말로) */
type PlacePick =
  | { type: 'here' }
  | { type: 'center' }
  | { type: 'station'; name: string }
  | { type: 'hospital'; name: string; lat: number | null; lng: number | null }
  | { type: 'custom' }

/** 바로 누르는 날(오늘·내일·모레). 그 밖의 날은 달력에서. 서버는 30일 안만 받음(HelpService.MAX_AHEAD) */
const QUICK_DAYS = [0, 1, 2]
const MAX_DAY = 29
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17]

function dayLabel(offset: number) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const names = ['오늘', '내일', '모레']
  const md = `${d.getDate()}일(${'일월화수목금토'[d.getDay()]})`
  return offset < names.length ? `${names[offset]} ${md}` : `${d.getMonth() + 1}월 ${md}`
}

function hourLabel(h: number) {
  return h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`
}

/** footer(역할 바꾸기)는 요청을 쓰는 동안 숨김 */
function ElderView({ token, footer }: { token: string; footer: ReactNode }) {
  const mine = useQuery({ queryKey: ['help', 'mine', token], queryFn: () => fetchMyHelpRequests(token) })
  const [writing, setWriting] = useState(false)
  const [sent, setSent] = useState(false)

  // 요청을 쓰는 동안엔 그것만 보여 줌 (한 화면에 할 일 하나)
  if (writing || (mine.isSuccess && mine.data.length === 0 && !sent)) {
    return (
      <RequestForm
        token={token}
        onCancel={mine.data?.length ? () => setWriting(false) : undefined}
        onSent={() => {
          setWriting(false)
          setSent(true)
          mine.refetch()
        }}
      />
    )
  }
  return (
    <>
      {sent && (
        <div className="card help-sent" role="status">
          <div className="round-ic" style={{ background: 'var(--teal-soft)', color: 'var(--teal-ink)' }}>
            <Icon name="s-ok" size={44} />
          </div>
          <b>도움 요청을 보냈어요</b>
          <p>가까운 학생이 수락하면 아래 '내 요청'에 학생 이름이 보여요.</p>
        </div>
      )}
      <button className="btn btn-pink btn-main" onClick={() => (setSent(false), setWriting(true))}>
        <Icon name="hands" size={34} />
        새 도움 요청하기
        <Icon name="next" size={26} className="chev" />
      </button>
      <h3 className="sec-h">내 요청</h3>
      {mine.isPending ? (
        <LoadingState />
      ) : mine.isError ? (
        <ErrorState message={errorMessage(mine.error)} onRetry={() => void mine.refetch()} />
      ) : mine.data.length === 0 ? (
        <p className="note">아직 요청이 없어요.</p>
      ) : (
        mine.data.map((r) => <ElderRequestCard key={r.id} r={r} token={token} onChanged={() => (setSent(false), mine.refetch())} />)
      )}
      {footer}
    </>
  )
}

function RequestForm({ token, onSent, onCancel }: { token: string; onSent: () => void; onCancel?: () => void }) {
  const [kind, setKind] = useState<HelpKind>('HOSPITAL')
  const [day, setDay] = useState(1)
  const [step, setStep] = useState(0)
  const [editing, setEditing] = useState(false) // 확인 화면에서 '바꾸기'로 왔으면 고친 뒤 바로 확인 화면으로
  const [reached, setReached] = useState(0) // 가 본 가장 뒤 단계. 아직 고르지 않은 단계의 기본값은 고른 것처럼 보이지 않게
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [hour, setHour] = useState(10)
  const [pick, setPick] = useState<PlacePick | null>(null)
  const [customPlace, setCustomPlace] = useState('')
  const [contact, setContact] = useState('')
  const [memoPicks, setMemoPicks] = useState<string[]>([])
  const [memoExtra, setMemoExtra] = useState('')
  const fav = useFavorites()
  const favHospitals = useHospitals({ ids: fav.ids }, DEFAULT_COORDS, fav.ids.length > 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now] = useState(() => Date.now()) // 화면을 연 시각 기준

  const meet = new Date(now)
  meet.setDate(meet.getDate() + day)
  meet.setHours(hour, 0, 0, 0)
  const past = meet.getTime() < now
  const contactOk = !contact || /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(contact) // 서버(HelpDtos)와 같은 규칙
  // 가까운 학생에게 먼저 보이게 하는 대략 위치. 만날 곳을 고를 때 미리 물어서 보낼 때 기다리지 않게
  const coordsRef = useRef<Promise<{ lat: number; lng: number } | null> | null>(null)
  const choosePlace = (p: PlacePick) => {
    setPick(p)
    if (p.type !== 'hospital') coordsRef.current = currentCoords()
  }

  const place =
    pick?.type === 'here'
      ? '지금 계신 곳 (지도 위치)'
      : pick?.type === 'center'
        ? '동네 주민센터 앞'
        : pick?.type === 'station' || pick?.type === 'hospital'
          ? `${pick.name} 앞`
          : pick?.type === 'custom'
            ? customPlace.trim()
            : ''
  const memo = [...memoPicks, memoExtra.trim()].filter(Boolean).join('. ')
  const toggleMemo = (m: string) => setMemoPicks((xs) => (xs.includes(m) ? xs.filter((x) => x !== m) : [...xs, m]))
  const chooseKind = (k: HelpKind) => {
    setKind(k)
    setMemoPicks((xs) => xs.filter((x) => MEMO_COMMON.includes(x))) // 종류를 바꾸면 그 종류 문장만 지움
  }

  const send = async () => {
    setBusy(true)
    setError(null)
    // 병원 앞이면 병원 좌표, 그 밖에는 지금 위치(가까운 학생에게 먼저 보이게). '지금 계신 곳'은 위치가 꼭 필요
    const coords =
      pick?.type === 'hospital' && pick.lat !== null && pick.lng !== null ? { lat: pick.lat, lng: pick.lng }
        : pick?.type === 'here'
          ? await (coordsRef.current ?? currentCoords())
          : await Promise.race([coordsRef.current, new Promise<null>((r) => setTimeout(r, 1_500, null))]) // 없어도 되므로 잠깐만 기다림
    if (pick?.type === 'here' && !coords) {
      setError("위치를 알 수 없어요. 휴대폰 위치를 켜거나, '어디서'를 바꿔 주세요.")
      setBusy(false)
      return
    }
    try {
      await createHelpRequest(token, {
        kind,
        place,
        meetAt: meet.toISOString(),
        memo: memo || undefined,
        contact: contact.trim() || undefined,
        ...(coords ?? {}),
      })
      onSent()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const STEP_TITLES = [
    '어떤 도움이 필요하세요?',
    '어느 날 만날까요?',
    '몇 시에 만날까요?',
    '어디서 만날까요?',
    '어떻게 도와드릴까요?',
    '이대로 보낼까요?',
  ]
  const last = STEP_TITLES.length - 1
  const go = (n: number) => {
    setStep(n)
    if (n === last) setEditing(false)
    setReached((r) => Math.max(r, n))
    titleRef.current?.focus({ preventScroll: true }) // 화면 읽기가 새 질문부터 읽게
    window.scrollTo(0, 0)
  }
  /** 날짜를 바꾸면 시간도 이어서 고르고, 그 밖엔 고친 뒤 바로 확인 화면으로 */
  const next = () => go(editing && step !== 1 ? last : step + 1)
  const edit = (n: number) => {
    setEditing(true)
    go(n)
  }
  /** 하나만 고르는 단계는 누르면 바로 다음으로 (누를 일 줄이기) */
  const pickAndNext = (fn: () => void) => {
    fn()
    next()
  }
  const answered = step < reached
  const back = () => (editing && step !== last ? go(step === 2 ? 1 : last) : step === 0 ? onCancel?.() : go(step - 1))
  const todayHourPast = (h: number) => day === 0 && new Date(now).getHours() >= h

  return (
    <div className="help-wiz">
      <div className="steps" aria-hidden>
        {STEP_TITLES.map((_, i) => (
          <span key={i} className={i <= step ? 'on' : undefined} />
        ))}
      </div>
      <div className="help-wiz-top">
        {(step > 0 || editing || onCancel) && (
          <button className="help-back" onClick={back}>
            <Icon name="back" size={22} />
            {step === 0 && !editing ? '닫기' : '이전'}
          </button>
        )}
        <span className="note">
          {STEP_TITLES.length}단계 중 {step + 1}단계
        </span>
      </div>
      <h2 className="help-q" ref={titleRef} tabIndex={-1} aria-live="polite">{STEP_TITLES[step]}</h2>

      {step === 0 && (
        <div className="help-tiles">
          {KINDS.map((k) => (
            <button
              key={k.kind}
              className={`help-tile${answered && kind === k.kind ? ' on' : ''}`}
              aria-pressed={answered && kind === k.kind}
              onClick={() => pickAndNext(() => chooseKind(k.kind))}
            >
              <Icon name={k.icon} size={44} />
              {k.label}
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <>
          <div className="help-hours big">
            {QUICK_DAYS.map((d) => (
              <button
                key={d}
                className={`help-opt help-day${answered && day === d ? ' on' : ''}`}
                aria-pressed={answered && day === d}
                onClick={() => pickAndNext(() => setDay(d))}
              >
                <b>{dayLabel(d).split(' ')[0]}</b>
                {dayLabel(d).split(' ')[1]}
              </button>
            ))}
          </div>
          <p className="help-sub" style={{ marginTop: 18 }}>
            다른 날은 달력에서 고르세요
          </p>
          <DayCalendar now={now} day={answered ? day : null} onPick={(d) => pickAndNext(() => setDay(d))} />
        </>
      )}

      {step === 2 && (
        <>
          {[
            ['오전', HOURS.filter((h) => h < 12)],
            ['오후', HOURS.filter((h) => h >= 12)],
          ].map(([label, hs]) => (
            <div key={label as string}>
              <p className="help-sub">{label as string}</p>
              <div className="help-hours big">
                {(hs as number[]).map((h) => (
                  <button
                    key={h}
                    className={`help-opt${answered && hour === h && !todayHourPast(h) ? ' on' : ''}`}
                    aria-pressed={answered && hour === h && !todayHourPast(h)}
                    disabled={todayHourPast(h)}
                    onClick={() => pickAndNext(() => setHour(h))}
                  >
                    {hourLabel(h).replace(/^(오전|오후) /, '')}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {day === 0 && <p className="form-hint">지난 시간은 고를 수 없어요.</p>}
        </>
      )}

      {step === 3 && (
        <div className="help-list">
          <button className={`help-opt${pick?.type === 'here' ? ' on' : ''}`} onClick={() => pickAndNext(() => choosePlace({ type: 'here' }))}>
            <span>
              <Icon name="pin" size={26} style={{ color: 'var(--pink)' }} /> 지금 계신 곳
            </span>
            <Icon name="next" size={24} />
          </button>
          <button
            className={`help-opt${pick?.type === 'center' ? ' on' : ''}`}
            onClick={() => pickAndNext(() => choosePlace({ type: 'center' }))}
          >
            <span>
              <Icon name="doc" size={26} style={{ color: 'var(--teal)' }} /> 동네 주민센터 앞
            </span>
            <Icon name="next" size={24} />
          </button>
          {(favHospitals.data ?? []).map((h) => (
            <button
              key={h.id}
              className={`help-opt${pick?.type === 'hospital' && pick.name === h.name ? ' on' : ''}`}
              onClick={() => pickAndNext(() => choosePlace({ type: 'hospital', name: h.name, lat: h.lat, lng: h.lng }))}
            >
              <span>
                <Icon name="star" size={26} style={{ color: 'var(--pink)' }} /> {h.name} 앞
              </span>
              <Icon name="next" size={24} />
            </button>
          ))}
          <p className="help-sub">지하철역 앞</p>
          <div className="help-hours big">
            {STATIONS.map((st) => (
              <button
                key={st}
                className={`help-opt${pick?.type === 'station' && pick.name === st ? ' on' : ''}`}
                onClick={() => pickAndNext(() => choosePlace({ type: 'station', name: st }))}
              >
                {st}
              </button>
            ))}
          </div>
          <button
            className={`help-opt${pick?.type === 'custom' ? ' on' : ''}`}
            style={{ marginTop: 6 }}
            onClick={() => choosePlace({ type: 'custom' })}
          >
            <span>
              <Icon name="mic" size={26} style={{ color: 'var(--teal)' }} /> 다른 곳 (말하거나 쓰기)
            </span>
          </button>
          {pick?.type === 'custom' && (
            <div className="card">
              <VoiceButton onText={(t) => setCustomPlace(t.slice(0, 100))} label="눌러서 만날 곳 말하기" big />
              <div className="field" style={{ marginTop: 10 }}>
                <Icon name="pin" size={20} style={{ color: 'var(--pink)', flex: 'none' }} />
                <input
                  id="help-place"
                  value={customPlace}
                  maxLength={100}
                  onChange={(e) => setCustomPlace(e.target.value)}
                  placeholder="예) 상계주공 5단지 정문"
                />
              </div>
              <button className="btn btn-pink" style={{ marginTop: 12 }} disabled={!customPlace.trim()} onClick={next}>
                다음
              </button>
            </div>
          )}
        </div>
      )}

      {step === 4 && (
        <>
          <p className="note" style={{ marginBottom: 10 }}>
            여러 개 골라도 돼요. 없으면 그냥 '다음'을 누르세요.
          </p>
          <div className="help-list">
            {[...MEMO_CHOICES[kind], ...MEMO_COMMON].map((m) => (
              <button
                key={m}
                className={`help-opt check${memoPicks.includes(m) ? ' on' : ''}`}
                onClick={() => toggleMemo(m)}
                aria-pressed={memoPicks.includes(m)}
              >
                <span className="help-box">{memoPicks.includes(m) && <Icon name="s-ok" size={26} />}</span>
                <span style={{ flex: 1 }}>{m}</span>
              </button>
            ))}
          </div>
          <VoiceButton onText={(t) => setMemoExtra((x) => `${x} ${t}`.trim().slice(0, 150))} label="더 하실 말씀은 눌러서 말하기" big />
          <label className="form-label" htmlFor="help-memo" style={{ marginTop: 14 }}>
            더 하실 말씀 (안 적어도 돼요)
          </label>
          <div className="field area">
            <textarea id="help-memo" value={memoExtra} maxLength={150} rows={3} onChange={(e) => setMemoExtra(e.target.value)} placeholder="예) 지팡이를 짚고 있어요" />
          </div>
          {memoExtra && (
            <button className="admin-link" onClick={() => setMemoExtra('')}>
              모두 지우기
            </button>
          )}
          <div className="help-next">
            <button className="btn btn-pink" onClick={next}>
              다음
            </button>
          </div>
        </>
      )}

      {step === last && (
        <>
          <dl className="help-summary">
            <div>
              <dt>무엇을</dt>
              <dd>{KINDS.find((k) => k.kind === kind)?.label}</dd>
              <button onClick={() => edit(0)}>바꾸기</button>
            </div>
            <div>
              <dt>언제</dt>
              <dd>{meetText(meet.toISOString())}</dd>
              <button onClick={() => edit(1)}>바꾸기</button>
            </div>
            <div>
              <dt>어디서</dt>
              <dd>{place}</dd>
              <button onClick={() => edit(3)}>바꾸기</button>
            </div>
            <div>
              <dt>부탁</dt>
              <dd>{memo || '없음'}</dd>
              <button onClick={() => edit(4)}>바꾸기</button>
            </div>
          </dl>
          {past && <p className="form-err">이미 지난 시간이에요. '언제'를 바꿔 주세요.</p>}
          <details className="help-more">
            <summary>연락처 남기기 (안 해도 돼요)</summary>
            <VoiceButton onText={(t) => setContact(t.replace(/[^0-9-]/g, '').slice(0, 30))} label="눌러서 번호 말하기" big />
            <div className="field" style={{ marginTop: 8 }}>
              <Icon name="phone" size={20} style={{ color: 'var(--teal)', flex: 'none' }} />
              <input
                id="help-contact"
                value={contact}
                maxLength={30}
                inputMode="tel"
                onChange={(e) => setContact(e.target.value.replace(/[^0-9-]/g, ''))}
                aria-invalid={!contactOk}
                placeholder="010-0000-0000"
              />
            </div>
            {!contactOk && <p className="form-err">전화번호를 끝까지 넣어 주세요. 예: 010-1234-5678</p>}
            <p className="form-hint">연결된 학생과 운영자만 볼 수 있어요.</p>
          </details>
          {error && <div className="form-err" role="alert">{error}</div>}
          <div className="help-next">
            <button className="btn btn-pink" disabled={busy || past || !place || !contactOk} onClick={send}>
              {busy ? '보내는 중…' : '도움 요청 보내기'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** 만날 날 달력 (12/18 QA: 목록에 없는 날도 고르게). 오늘부터 MAX_DAY일 뒤까지만 누를 수 있음. day는 오늘부터 며칠 뒤, 아직 안 골랐으면 null */
function DayCalendar({ now, day, onPick }: { now: number; day: number | null; onPick: (day: number) => void }) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const lastDay = new Date(today)
  lastDay.setDate(lastDay.getDate() + MAX_DAY)
  const picked = new Date(today)
  picked.setDate(picked.getDate() + (day ?? 0))
  // 처음엔 고른 날이 있는 달을 보여 줌
  const [month, setMonth] = useState(() => new Date(picked.getFullYear(), picked.getMonth(), 1))
  const isFirst = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()
  const isLast = month.getFullYear() === lastDay.getFullYear() && month.getMonth() === lastDay.getMonth()
  const move = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  const blanks = month.getDay() // 1일 앞 빈칸(일요일 시작)
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offsetOf = (date: number) =>
    Math.round((new Date(month.getFullYear(), month.getMonth(), date).getTime() - today.getTime()) / 86_400_000)

  return (
    <div className="help-cal">
      <div className="help-cal-top">
        <button onClick={() => move(-1)} disabled={isFirst} aria-label="지난 달">
          <Icon name="back" size={26} />
        </button>
        <b>
          {month.getFullYear()}년 {month.getMonth() + 1}월
        </b>
        <button onClick={() => move(1)} disabled={isLast} aria-label="다음 달">
          <Icon name="next" size={26} />
        </button>
      </div>
      <div className="help-cal-grid" role="grid">
        {'일월화수목금토'.split('').map((w, i) => (
          <span key={w} className={`help-cal-w${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}`}>
            {w}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = i + 1
          const off = offsetOf(date)
          const wd = (blanks + i) % 7
          const can = off >= 0 && off <= MAX_DAY
          return (
            <button
              key={date}
              className={`help-cal-d${wd === 0 ? ' sun' : wd === 6 ? ' sat' : ''}${off === day ? ' on' : ''}${off === 0 ? ' today' : ''}`}
              disabled={!can}
              aria-pressed={off === day}
              aria-label={`${month.getMonth() + 1}월 ${date}일 ${'일월화수목금토'[wd]}요일${off === 0 ? ' 오늘' : ''}`}
              onClick={() => onPick(off)}
            >
              {date}
              {off === 0 && <small>오늘</small>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** 요청 보낼 때 한 번만 위치를 물음. 거절하거나 늦으면 좌표 없이 보냄 */
function currentCoords(): Promise<{ lat: number; lng: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000 }),
      () => resolve(null),
      { maximumAge: 300_000, timeout: 8_000 },
    )
  })
}

function StatusPill({ r }: { r: HelpRequest }) {
  const cls = r.status === 'OPEN' ? 'b-mid' : r.status === 'CANCELED' ? 'b-none' : 'b-free'
  return <span className={`badge ${cls}`}>{STATUS_NAMES[r.status]}</span>
}

const REPORT_REASONS: [ReportReason, string][] = [
  ['NO_SHOW', '약속한 때 오지 않았어요'],
  ['MONEY', '돈이나 물건을 달라고 했어요'],
  ['RUDE', '말이나 행동이 불편했어요'],
  ['OTHER', '다른 문제가 있어요'],
]

/** 신고: 글을 쓰지 않고 이유만 누르면 운영자에게 감 */
function ReportButton({ r, token }: { r: HelpRequest; token: string }) {
  const [state, setState] = useState<'closed' | 'open' | 'busy' | 'sent'>('closed')
  const [error, setError] = useState<string | null>(null)
  const send = async (reason: ReportReason) => {
    setState('busy')
    setError(null)
    try {
      await reportHelp(token, r.id, reason)
      setState('sent')
    } catch (e) {
      setError(errorMessage(e))
      setState('open')
    }
  }
  if (state === 'sent') return <p className="form-ok" role="status">신고했어요. 운영자가 확인할게요.</p>
  return (
    <>
      <button className="help-report" onClick={() => setState('open')}>
        <Icon name="siren" size={20} />
        신고하기
      </button>
      {state !== 'closed' && (
        <Modal label="신고하기" onClose={() => setState('closed')}>
          <h3>어떤 일이 있었나요?</h3>
          <p>누르면 운영자에게 바로 알려요. 위험하면 먼저 112에 전화하세요.</p>
          <div className="help-list">
            {REPORT_REASONS.map(([reason, label]) => (
              <button key={reason} className="help-opt" disabled={state === 'busy'} onClick={() => send(reason)}>
                {label}
              </button>
            ))}
          </div>
          {error && <div className="form-err" role="alert">{error}</div>}
          <a className="btn btn-line" style={{ marginTop: 12 }} href="tel:112">
            112 전화하기
          </a>
          <button className="btn btn-ghost" onClick={() => setState('closed')}>
            닫기
          </button>
        </Modal>
      )}
    </>
  )
}

function ElderRequestCard({ r, token, onChanged }: { r: HelpRequest; token: string; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cancel = async () => {
    setAsking(false)
    setBusy(true)
    setError(null)
    try {
      await cancelHelpRequest(token, r.id)
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={`card help-card${r.status === 'CANCELED' ? ' canceled' : ''}`}>
      <div className="help-card-top">
        <b>{r.kindName}</b>
        <StatusPill r={r} />
      </div>
      <p className="help-when">{meetText(r.meetAt)}</p>
      <p className="help-where">
        <Icon name="pin" size={18} style={{ color: 'var(--pink)', flex: 'none' }} /> {r.place}
      </p>
      {r.helper && r.status !== 'CANCELED' && (
        <div className="tip" style={{ marginTop: 10 }}>
          <Icon name="hands" size={22} />
          <span>
            {r.helper.schoolName} {r.helper.nickname} 학생이 찾아가요
          </span>
        </div>
      )}
      {r.status === 'OPEN' && (
        <p className="note" style={{ marginTop: 8 }}>
          가까운 학생이 수락하면 여기에 이름이 보여요.
        </p>
      )}
      {(r.status === 'OPEN' || r.status === 'MATCHED') && (
        <button className="btn btn-line btn-sm" style={{ marginTop: 12 }} disabled={busy} onClick={() => setAsking(true)}>
          {busy ? '취소하는 중…' : '요청 취소'}
        </button>
      )}
      {r.helper && <ReportButton r={r} token={token} />}
      {error && (
        <div className="form-err" role="alert">
          {error}
        </div>
      )}
      {asking && (
        <ConfirmModal title="이 요청을 취소할까요?" confirmLabel="요청 취소하기" onConfirm={cancel} onClose={() => setAsking(false)}>
          {meetText(r.meetAt)}
          <br />
          {r.place}에서 만나는 {r.kindName}이에요.
        </ConfirmModal>
      )}
    </div>
  )
}

// ── 학생 ──

function StudentView({
  token,
  schoolLevel,
  helperStatus,
  onRecheck,
}: {
  token: string
  schoolLevel: SchoolLevel
  helperStatus: HelperStatus
  onRecheck: () => void
}) {
  const [tab, setTab] = useState<'open' | 'mine'>('open')
  return (
    <>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button aria-pressed={tab === 'open'} className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>
          도움 기다리는 분
        </button>
        <button aria-pressed={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>
          내 활동
        </button>
      </div>
      {tab === 'open' && helperStatus !== 'APPROVED' ? (
        <div className="card state">
          {helperStatus === 'BLOCKED' ? (
            <p>지금은 봉사 활동을 할 수 없어요.</p>
          ) : (
            <>
              <p>
                <b>운영자가 확인하고 있어요</b>
              </p>
              <p style={{ marginTop: 6 }}>어르신이 안심하실 수 있게 학생을 확인한 뒤 연결해요. 확인이 끝나면 여기에 요청이 보여요.</p>
              <button className="btn btn-line btn-sm" onClick={onRecheck}>
                확인됐는지 보기
              </button>
            </>
          )}
        </div>
      ) : tab === 'open' ? (
        <OpenList token={token} onAccepted={() => setTab('mine')} />
      ) : (
        <Activities token={token} schoolLevel={schoolLevel} onFind={() => setTab('open')} />
      )}
    </>
  )
}

function OpenList({ token, onAccepted }: { token: string; onAccepted: () => void }) {
  const loc = useLocation()
  const ready = loc.status !== 'pending'
  const list = useQuery({
    queryKey: ['help', 'open', token, loc.status, loc.lat, loc.lng],
    queryFn: () => (loc.status === 'ok' ? fetchOpenHelpRequests(token, loc.lat, loc.lng) : fetchOpenHelpRequests(token)),
    enabled: ready,
    refetchInterval: 60_000,
  })
  const [busyId, setBusyId] = useState<number | null>(null)
  const [asking, setAsking] = useState<HelpRequest | null>(null)
  const [error, setError] = useState<string | null>(null)

  const accept = async (r: HelpRequest) => {
    setAsking(null)
    setBusyId(r.id)
    setError(null)
    try {
      await acceptHelpRequest(token, r.id)
      onAccepted()
    } catch (e) {
      setError(errorMessage(e))
      list.refetch()
    } finally {
      setBusyId(null)
    }
  }

  if (!ready || list.isPending) return <LoadingState message="가까운 요청을 찾는 중이에요…" />
  if (list.isError) return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
  return (
    <>
      <p className="note" style={{ marginBottom: 10 }}>
        {loc.status === 'ok' ? '내 위치에서 가까운 순이에요.' : '위치를 몰라서 만날 시간 순으로 보여 드려요.'} 수락하면 어르신 이름과
        연락처가 보여요.
      </p>
      {error && (
        <div className="form-err" role="alert" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}
      {list.data.length === 0 && <div className="state">지금은 기다리는 요청이 없어요. 새 요청이 오면 여기에 보여요.</div>}
      {list.data.map((r) => (
        <div key={r.id} className="card help-card">
          <div className="help-card-top">
            <b>{r.kindName}</b>
            {r.distanceM !== null && <span className="badge b-free">{formatDistance(r.distanceM)}</span>}
          </div>
          <p className="help-when">{meetText(r.meetAt)}</p>
          <p className="help-where">
            <Icon name="pin" size={18} style={{ color: 'var(--pink)', flex: 'none' }} /> {r.place}
          </p>
          {r.memo && (
            <p className="note" style={{ marginTop: 6 }}>
              {r.memo}
            </p>
          )}
          <button className="btn btn-teal btn-sm" style={{ marginTop: 12 }} disabled={busyId !== null} onClick={() => setAsking(r)}>
            {busyId === r.id ? '수락하는 중…' : '제가 도와드릴게요'}
          </button>
        </div>
      ))}
      {asking && (
        <ConfirmModal title="이 요청을 수락할까요?" confirmLabel="수락하기" onConfirm={() => accept(asking)} onClose={() => setAsking(null)}>
          {meetText(asking.meetAt)}
          <br />
          {asking.place}에서 만나는 {asking.kindName}이에요.
        </ConfirmModal>
      )}
    </>
  )
}

function Activities({ token, schoolLevel, onFind }: { token: string; schoolLevel: SchoolLevel; onFind: () => void }) {
  const list = useQuery({ queryKey: ['help', 'activities', token], queryFn: () => fetchMyActivities(token) })
  const now = list.dataUpdatedAt // 목록을 받은 시각 기준
  const [busyId, setBusyId] = useState<number | null>(null)

  const [asking, setAsking] = useState<{ r: HelpRequest; what: 'done' | 'giveUp' } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const act = async (id: number, action: () => Promise<unknown>) => {
    setAsking(null)
    setBusyId(id)
    setError(null)
    try {
      await action()
      list.refetch()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  if (list.isPending) return <LoadingState />
  if (list.isError) return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
  const confirmed = list.data.filter((r) => r.status === 'CONFIRMED')
  const hours = confirmed.reduce((s, r) => s + Number(r.hours ?? 0), 0)
  return (
    <>
      <div className="card help-sum">
        <div>
          <span className="note">확인된 {CREDIT_NAMES[schoolLevel]}</span>
          <b>
            {confirmed.length}번 · {hours}시간
          </b>
        </div>
        {confirmed.length > 0 && (
          <Link to="/help/certificate" className="btn btn-tline btn-sm" style={{ width: 'auto', padding: '0 16px' }}>
            확인서 보기
          </Link>
        )}
      </div>
      {error && (
        <div className="form-err" role="alert" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}
      {list.data.length === 0 && (
        <div className="state">
          <p>아직 수락한 도움이 없어요.</p>
          <button className="btn btn-line btn-sm" onClick={onFind}>
            도움 기다리는 분 보기
          </button>
        </div>
      )}
      {list.data.map((r) => {
        const started = new Date(r.meetAt).getTime() <= now
        return (
          <div key={r.id} className={`card help-card${r.status === 'CANCELED' ? ' canceled' : ''}`}>
            <div className="help-card-top">
              <b>{r.kindName}</b>
              <StatusPill r={r} />
            </div>
            <p className="help-when">{meetText(r.meetAt)}</p>
            <p className="help-where">
              <Icon name="pin" size={18} style={{ color: 'var(--pink)', flex: 'none' }} /> {r.place}
            </p>
            {r.status === 'MATCHED' && (
              <div className="tip" style={{ marginTop: 10, display: 'block' }}>
                {r.requesterName ?? '어르신'}님{r.contact ? ` · ${r.contact}` : ''}
                {r.memo && <div style={{ fontWeight: 600, marginTop: 4 }}>{r.memo}</div>}
                {r.lat != null && r.lng != null && (
                  <a
                    className="admin-link"
                    style={{ display: 'inline-block', marginTop: 6, padding: 0 }}
                    href={mapUrl(r.place, r.lat, r.lng)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    만날 곳 지도로 보기 ›
                  </a>
                )}
              </div>
            )}
            {r.status === 'CONFIRMED' && <p className="form-ok">{r.hours}시간 인정됐어요.</p>}
            {r.status === 'DONE' && (
              <p className="note" style={{ marginTop: 8 }}>
                운영자가 확인하면 확인서에 들어가요.
              </p>
            )}
            {r.status === 'MATCHED' && (
              <div className="h-act">
                <button
                  className="btn btn-line"
                  disabled={busyId !== null}
                  onClick={() => setAsking({ r, what: 'giveUp' })}
                >
                  못 가요
                </button>
                <button
                  className="btn btn-teal"
                  disabled={busyId !== null || !started}
                  onClick={() => setAsking({ r, what: 'done' })}
                >
                  도움 마침
                </button>
              </div>
            )}
            {r.status === 'MATCHED' && !started && <p className="form-hint">만날 시간이 지나면 '도움 마침'을 누를 수 있어요.</p>}
            {r.status !== 'CANCELED' && <ReportButton r={r} token={token} />}
          </div>
        )
      })}
      {asking?.what === 'giveUp' && (
        <ConfirmModal
          title="못 가게 됐나요?"
          confirmLabel="못 가요"
          onConfirm={() => act(asking.r.id, () => giveUpHelpRequest(token, asking.r.id))}
          onClose={() => setAsking(null)}
        >
          다른 학생이 도울 수 있게 돌려놓을게요.
        </ConfirmModal>
      )}
      {asking?.what === 'done' && (
        <ConfirmModal
          title="도움을 마쳤나요?"
          confirmLabel="도움 마침"
          onConfirm={() => act(asking.r.id, () => doneHelpRequest(token, asking.r.id))}
          onClose={() => setAsking(null)}
        >
          운영자가 확인하면 확인서에 들어가요.
        </ConfirmModal>
      )}
    </>
  )
}

/** 만날 곳까지 걸어가는 길 (휴대폰은 네이버지도 앱, PC는 웹) */
function mapUrl(name: string, lat: number, lng: number) {
  const os = mobileOS()
  return os ? naverRouteUrl('walk', name, lat, lng, os) : naverWebRouteUrl('walk', name, lat, lng)
}
