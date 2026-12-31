import { useRef, useState } from 'react'
import { errorMessage } from '../../api/client'
import { createHelpRequest, meetText, type HelpKind } from '../../api/help'
import { useHospitals } from '../../api/hospitals'
import Icon from '../../components/Icon'
import VoiceButton from '../../components/VoiceButton'
import { currentCoords, DEFAULT_COORDS, type Coords } from '../../lib/location'
import { useFavorites } from '../../lib/storage'
import DayCalendar from './DayCalendar'

const KINDS: { kind: HelpKind; icon: string; label: string }[] = [
  { kind: 'HOSPITAL', icon: 'hosp', label: '병원 동행' },
  { kind: 'PAPER', icon: 'doc', label: '서류 발급' },
  { kind: 'PHONE', icon: 'mobile', label: '휴대폰 사용' },
  { kind: 'OTHER', icon: 'hands', label: '다른 도움' },
]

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

/** 바로 누르는 날(오늘·내일·모레). 그 밖의 날은 달력에서 */
const QUICK_DAYS = [0, 1, 2]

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

export default function RequestForm({ token, onSent, onCancel }: { token: string; onSent: () => void; onCancel?: () => void }) {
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
  const coordsRef = useRef<Promise<Coords | null> | null>(null)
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
