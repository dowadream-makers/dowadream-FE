import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  adminLogin,
  createDevice,
  deleteDevice,
  fetchAdminHospitals,
  fetchAdminMe,
  fetchHospitalPage,
  renameDevice,
  renewDeviceKey,
  setConsultMinutes,
  setDeviceMode,
  setHospitalWaiting,
  setWaitingFactor,
  setWaitOverride,
  type AdminDevice,
  type ConsultBasis,
  type HospitalPageData,
} from '../api/admin'
import { ApiError, BASE_URL, errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { ErrorState, LoadingState } from '../components/Screen'
import { computeFromRows, fromDaily, guessColumns, type ColumnMap } from '../lib/consultCalc'
import { timeAgo } from '../lib/format'
import { KEYS, useStored } from '../lib/storage'

/**
 * 병원 전용 관리 페이지 (/hospital, 12/18).
 * 병원 계정: 자기 병원만. 전체 관리자: 병원을 골라(?id=) 같은 화면을 봄.
 * 설계: docs/superpowers/specs/2026-12-18-hospital-page-design.md
 */
export default function HospitalPage() {
  const [token, setToken] = useStored(KEYS.adminToken)
  if (!token) return <HospitalLogin onLogin={setToken} />
  return <HospitalHome token={token} logout={() => setToken(null)} />
}

const SOURCE_NAMES = {
  ADMIN: '직원이 넣은 인원',
  SENSOR: '장치가 센 인원',
  HOSPITAL: '병원 안내',
} as const
const HOLDS = [
  [30, '30분'],
  [60, '1시간'],
  [120, '2시간'],
] as const
const clockText = (iso: string) =>
  new Date(iso).toLocaleTimeString('ko-KR', {
    hour: 'numeric',
    minute: '2-digit',
  })
const dateText = (iso: string) => `${new Date(iso).getMonth() + 1}월 ${new Date(iso).getDate()}일`

function useAction(onError: (e: unknown) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      after?.()
    } catch (e) {
      onError(e)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, setError }
}

function HospitalHome({ token, logout }: { token: string; logout: () => void }) {
  const [params, setParams] = useSearchParams()
  const onError = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout()
  }
  const me = useQuery({
    queryKey: ['admin', 'me', token],
    queryFn: () => fetchAdminMe(token).catch((e) => (onError(e), Promise.reject(e))),
  })
  const isSuper = me.data ? me.data.hospitalId === null : false
  const picked = Number(params.get('id')) || null
  const hospitalId = me.data?.hospitalId ?? picked

  return (
    <div className="admin">
      <header className="admin-head">
        <div className="brand">
          <Icon name="logo" size={30} height={28} />
          도와드림 <span className="pill pill-blush">병원</span>
        </div>
        {isSuper && (
          <span className="admin-inline">
            {picked && (
              <button className="admin-link" onClick={() => setParams({})}>
                다른 병원 고르기
              </button>
            )}
            <Link className="admin-link" to="/admin">
              전체 관리로
            </Link>
          </span>
        )}
        <button className="admin-link" onClick={logout}>
          {me.data ? `${me.data.loginId} 로그아웃` : '로그아웃'}
        </button>
      </header>
      <main className="admin-main">
        {me.isPending ? (
          <LoadingState />
        ) : me.isError ? (
          <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
        ) : hospitalId ? (
          <HospitalBody token={token} id={hospitalId} onError={onError} />
        ) : (
          <HospitalPicker token={token} onError={onError} onPick={(id) => setParams({ id: String(id) })} />
        )}
      </main>
    </div>
  )
}

function HospitalLogin({ onLogin }: { onLogin: (token: string) => void }) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onLogin((await adminLogin(loginId, password)).token)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin admin-login">
      <form className="card" onSubmit={submit}>
        <div className="brand" style={{ justifyContent: 'center' }}>
          <Icon name="logo" size={34} height={31} />
          도와드림 <span className="pill pill-blush">병원</span>
        </div>
        <p className="muted" style={{ textAlign: 'center', margin: '8px 0 4px', fontWeight: 600 }}>
          병원 계정으로 로그인해요.
          <br />
          계정은 도와드림 팀에서 만들어 드려요.
        </p>
        <FormField label="아이디" value={loginId} onChange={setLoginId} autoComplete="username" />
        <FormField label="비밀번호" type="password" value={password} onChange={setPassword} autoComplete="current-password" error={error} />
        <button className="btn btn-pink" style={{ marginTop: 20 }} disabled={busy || !loginId || !password}>
          {busy ? '확인 중…' : '로그인'}
        </button>
      </form>
    </div>
  )
}

/** 전체 관리자만: 볼 병원 고르기 */
function HospitalPicker({ token, onError, onPick }: { token: string; onError: (e: unknown) => void; onPick: (id: number) => void }) {
  const [q, setQ] = useState('')
  const query = useQuery({
    queryKey: ['admin', 'hospitals', token],
    queryFn: () => fetchAdminHospitals(token, '').catch((e) => (onError(e), Promise.reject(e))),
  })
  const rows = (query.data ?? []).filter((h) => q.trim() && h.name.includes(q.trim())).slice(0, 20)
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <b style={{ fontSize: 18 }}>어느 병원 페이지를 볼까요?</b>
      <p className="note">전체 관리자는 병원을 골라 그 병원 직원이 보는 화면을 똑같이 볼 수 있어요.</p>
      <input
        className="admin-input"
        style={{ width: '100%', marginTop: 10 }}
        placeholder="병원 이름으로 찾기"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div style={{ marginTop: 8 }}>
        {rows.map((h) => (
          <button key={h.id} className="hosp-pick" onClick={() => onPick(h.id)}>
            <b>{h.name}</b> <span className="note">{h.address ?? ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function HospitalBody({ token, id, onError }: { token: string; id: number; onError: (e: unknown) => void }) {
  const query = useQuery({
    queryKey: ['admin', 'hospital-page', token, id],
    queryFn: () => fetchHospitalPage(token, id).catch((e) => (onError(e), Promise.reject(e))),
    refetchInterval: 30_000, // 장치 값은 3분, 직원 입력은 30분 뒤 사라지므로 자주 새로
  })
  if (query.isPending) return <LoadingState />
  // 새로 고침이 잠깐 실패해도 있던 화면(방금 만든 장치 키 포함)은 그대로 둔다
  if (!query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
  const data = query.data
  const props = { token, data, onError, reload: () => query.refetch() }
  return (
    <>
      <h1 className="hosp-title">
        {data.hospital.name}
        <span className="note"> {data.hospital.typeName ?? ''}</span>
      </h1>
      <div className="hosp-grid">
        <div className="hosp-col">
          <NowCard {...props} />
          <DevicesCard {...props} />
        </div>
        <ConsultCard {...props} />
      </div>
    </>
  )
}

type CardProps = {
  token: string
  data: HospitalPageData
  onError: (e: unknown) => void
  reload: () => void
}

function Section({ num, title, children }: { num: string; title: string; children: ReactNode }) {
  return (
    <section className="card hosp-card">
      <h2 className="hosp-h">
        <span className="hosp-num">{num}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

// ── ① 지금 앱에 보이는 값 ──

function NowCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const w = h.waiting
  const [people, setPeople] = useState('')
  const [minutes, setMinutes] = useState(h.waiting?.minutes && h.waiting.minutes >= 5 ? Math.min(180, h.waiting.minutes) : 20)
  const [hold, setHold] = useState<number>(30)
  const [open, setOpen] = useState<'people' | 'override' | null>(null)
  const act = useAction(onError)

  return (
    <Section num="1" title="지금 앱에 이렇게 보여요">
      {w ? (
        <div className="hosp-now">
          <div className="hosp-big">
            {w.people !== null && <>대기 {w.people}명 · </>}약 {w.minutes}분
          </div>
          <div className="note">
            {SOURCE_NAMES[w.source]} · {timeAgo(w.updatedAt)}
          </div>
        </div>
      ) : (
        <div className="hosp-now">
          <div className="hosp-big muted">대기 정보 없음</div>
          <div className="note">지금은 장치 값도, 직원이 넣은 인원도 없어요. 앱에는 "전화로 물어보세요"로 보여요.</div>
        </div>
      )}

      {data.overrideMinutes !== null && data.overrideUntil && (
        <div className="hosp-banner">
          <span>
            <b>약 {data.overrideMinutes}분</b>으로 안내 중 · {clockText(data.overrideUntil)}까지
          </span>
          <button className="admin-btn" disabled={act.busy} onClick={() => act.run(() => setWaitOverride(token, h.id, null), reload)}>
            지금 풀기
          </button>
        </div>
      )}

      <div className="hosp-actions">
        <button
          className="btn btn-line hosp-btn"
          aria-expanded={open === 'people'}
          onClick={() => setOpen(open === 'people' ? null : 'people')}
        >
          대기 인원 직접 넣기
        </button>
        <button
          className="btn btn-line hosp-btn"
          aria-expanded={open === 'override'}
          onClick={() => setOpen(open === 'override' ? null : 'override')}
        >
          예상 시간 잠깐 정하기
        </button>
      </div>

      {open === 'people' && (
        <div className="hosp-panel">
          <p className="note">지금 대기실에 기다리는 분 수를 넣으면 30분 동안 앱에 보여요. 장치 값보다 먼저 보여요.</p>
          <div className="admin-inline">
            <input
              className="admin-input admin-num"
              type="number"
              min={0}
              max={200}
              value={people}
              onChange={(e) => setPeople(e.target.value)}
              placeholder="명"
            />
            <button
              className="admin-btn"
              disabled={act.busy || people === ''}
              onClick={() =>
                act.run(
                  () => setHospitalWaiting(token, h.id, Number(people)),
                  () => (setPeople(''), reload()),
                )
              }
            >
              저장
            </button>
            {h.adminWaiting !== null && (
              <button
                className="admin-link"
                disabled={act.busy}
                onClick={() => act.run(() => setHospitalWaiting(token, h.id, null), reload)}
              >
                넣은 인원 지우기
              </button>
            )}
          </div>
        </div>
      )}

      {open === 'override' && (
        <div className="hosp-panel">
          <p className="note">
            의사 선생님이 자리를 비우셨을 때처럼 계산이 맞지 않을 때만 써요. 정한 시간이 지나면 저절로 계산값으로 돌아가요.
          </p>
          <div className="hosp-stepper" role="group" aria-label="예상 시간">
            <button className="admin-btn" aria-label="5분 줄이기" disabled={minutes <= 5} onClick={() => setMinutes(minutes - 5)}>
              −
            </button>
            <b>약 {minutes}분</b>
            <button className="admin-btn" aria-label="5분 늘리기" disabled={minutes >= 180} onClick={() => setMinutes(minutes + 5)}>
              +
            </button>
          </div>
          <div className="admin-inline" style={{ marginTop: 10 }}>
            <span className="note">이렇게 안내할 시간</span>
            {HOLDS.map(([m, label]) => (
              <button key={m} className="hosp-chip" aria-pressed={hold === m} onClick={() => setHold(m)}>
                {label}
              </button>
            ))}
          </div>
          <button
            className="btn btn-pink hosp-btn"
            style={{ marginTop: 12 }}
            disabled={act.busy}
            onClick={() =>
              act.run(
                () => setWaitOverride(token, h.id, minutes, hold),
                () => (setOpen(null), reload()),
              )
            }
          >
            약 {minutes}분으로 안내하기
          </button>
        </div>
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}

// ── ② 장치 ──

function DevicesCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [issued, setIssued] = useState<{
    id: string
    deviceKey: string
    title: string
  } | null>(null)
  const act = useAction(onError)
  const factor = data.waitingFactor
  const step = (d: number) => Math.round(Math.min(1.5, Math.max(0.5, factor + d)) * 10) / 10

  return (
    <Section num="2" title="장치">
      {issued && <KeyPanel {...issued} onDone={() => setIssued(null)} />}
      {data.devices.length === 0 && !issued && (
        <p className="muted">아직 등록된 장치가 없어요. 대기실 천장에 단 장치를 등록하면 인원을 저절로 세요.</p>
      )}
      {data.devices.map((d) => (
        <DeviceRow
          key={d.id}
          d={d}
          token={token}
          isSuper={data.isSuper}
          onError={onError}
          onChanged={reload}
          onKey={(key) =>
            setIssued({
              id: d.id,
              deviceKey: key,
              title: `${d.roomName ?? d.id} 새 키`,
            })
          }
        />
      ))}

      {adding ? (
        <div className="hosp-panel">
          <div className="admin-inline">
            <input
              className="admin-input"
              style={{ flex: 1 }}
              maxLength={30}
              placeholder="어디에 달았나요? (예: 1진료실 앞)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="admin-btn"
              disabled={act.busy || !name.trim()}
              onClick={() =>
                act.run(
                  async () => {
                    const r = await createDevice(token, h.id, name.trim())
                    setIssued({
                      id: r.device.id,
                      deviceKey: r.key,
                      title: `${r.device.roomName} 등록됨`,
                    })
                  },
                  () => (setName(''), setAdding(false), reload()),
                )
              }
            >
              등록
            </button>
            <button className="admin-link" onClick={() => setAdding(false)}>
              그만두기
            </button>
          </div>
        </div>
      ) : (
        <button className="btn btn-tline hosp-btn" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
          + 장치 등록
        </button>
      )}

      {data.devices.length > 0 && (
        <div className="hosp-panel">
          <b>장치 숫자가 실제와 다를 때</b>
          <p className="note" style={{ margin: '4px 0 10px' }}>
            앱 인원 = 장치가 센 인원 × <b>{factor.toFixed(1)}</b> (보호자까지 세는 걸 줄이는 값). 바꾸면 다음 보고(1분 안)부터 반영돼요.
          </p>
          <div className="hosp-actions">
            <button
              className="btn btn-line hosp-btn"
              disabled={act.busy || factor <= 0.5}
              onClick={() => act.run(() => setWaitingFactor(token, h.id, step(-0.1)), reload)}
            >
              많게 나와요 (줄이기)
            </button>
            <button
              className="btn btn-line hosp-btn"
              disabled={act.busy || factor >= 1.5}
              onClick={() => act.run(() => setWaitingFactor(token, h.id, step(0.1)), reload)}
            >
              적게 나와요 (늘리기)
            </button>
          </div>
        </div>
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}

function DeviceRow({
  d,
  token,
  isSuper,
  onError,
  onChanged,
  onKey,
}: {
  d: AdminDevice
  token: string
  isSuper: boolean
  onError: (e: unknown) => void
  onChanged: () => void
  onKey: (key: string) => void
}) {
  const [mode, setMode] = useState<'rename' | 'key' | 'delete' | null>(null)
  const [name, setName] = useState(d.roomName ?? '')
  const act = useAction(onError)
  const done = () => (setMode(null), onChanged())

  return (
    <div className="hosp-device">
      <div className="hosp-device-top">
        <div>
          <b style={{ fontSize: 18 }}>{d.roomName ?? '이름 없음'}</b>
          <div className="note">
            장치 ID {d.id}
            {d.mode === 'DEMO' && ' · 시연 모드'}
          </div>
        </div>
        <span className={`hosp-dot ${d.online ? 'on' : ''}`}>{d.online ? '켜짐' : '꺼짐'}</span>
      </div>
      <div className="note">
        {d.lastSeenAt ? `${timeAgo(d.lastSeenAt)} 보고` : '아직 보고가 없어요. 보드 설정을 확인해 주세요.'}
        {d.online && d.lastWaiting !== null && ` · 지금 ${d.lastWaiting}명 셈`}
      </div>
      <div className="admin-inline" style={{ marginTop: 6 }}>
        <button className="admin-link" onClick={() => setMode(mode === 'rename' ? null : 'rename')}>
          이름 바꾸기
        </button>
        <button className="admin-link" onClick={() => setMode(mode === 'key' ? null : 'key')}>
          키 다시 만들기
        </button>
        <button className="admin-link admin-danger" onClick={() => setMode(mode === 'delete' ? null : 'delete')}>
          빼기
        </button>
        {isSuper && (
          <button
            className="admin-link"
            disabled={act.busy}
            onClick={() => act.run(() => setDeviceMode(token, d.id, d.mode === 'DEMO' ? 'NORMAL' : 'DEMO'), onChanged)}
          >
            {d.mode === 'DEMO' ? '시연 모드 끄기' : '시연 모드 켜기'} (전체 관리자)
          </button>
        )}
      </div>
      {mode === 'rename' && (
        <div className="admin-inline" style={{ marginTop: 6 }}>
          <input className="admin-input" style={{ flex: 1 }} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          <button
            className="admin-btn"
            disabled={act.busy || !name.trim()}
            onClick={() => act.run(() => renameDevice(token, d.id, name.trim()), done)}
          >
            저장
          </button>
        </div>
      )}
      {mode === 'key' && (
        <Confirm
          text="새 키를 만들면 지금 키는 바로 안 먹혀요. 보드 설정 화면에 새 키를 다시 넣어야 해요."
          yes="새 키 만들기"
          busy={act.busy}
          onNo={() => setMode(null)}
          onYes={() => act.run(async () => onKey((await renewDeviceKey(token, d.id)).key), done)}
        />
      )}
      {mode === 'delete' && (
        <Confirm
          text="이 장치와 지금까지의 보고 기록을 지워요. 되돌릴 수 없어요."
          yes="빼기"
          danger
          busy={act.busy}
          onNo={() => setMode(null)}
          onYes={() => act.run(() => deleteDevice(token, d.id), done)}
        />
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </div>
  )
}

function Confirm({
  text,
  yes,
  danger,
  busy,
  onYes,
  onNo,
}: {
  text: string
  yes: string
  danger?: boolean
  busy: boolean
  onYes: () => void
  onNo: () => void
}) {
  return (
    <div className="hosp-confirm">
      <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{text}</p>
      <div className="admin-inline">
        <button className="admin-btn" style={danger ? { background: 'var(--red)' } : undefined} disabled={busy} onClick={onYes}>
          {yes}
        </button>
        <button className="admin-link" onClick={onNo}>
          아니요
        </button>
      </div>
    </div>
  )
}

/** 새 장치 ID·키를 한 번만 보여 주고 보드 설정 방법 안내 */
function KeyPanel({ id, deviceKey, title, onDone }: { id: string; deviceKey: string; title: string; onDone: () => void }) {
  const url = `${BASE_URL}/api/devices/${id}/reports`
  return (
    <div className="hosp-key">
      <b style={{ fontSize: 18 }}>{title}</b>
      <p className="note" style={{ margin: '4px 0 10px' }}>
        아래 키는 <b>지금 한 번만</b> 보여요. 창을 닫기 전에 보드에 넣어 주세요.
      </p>
      <ol className="hosp-steps">
        <li>
          장치를 병원 Wi-Fi에 먼저 연결해요. 처음이면 휴대폰 Wi-Fi에서 <b>Dowadream-Setup</b>에 접속해 병원 Wi-Fi를 고르면 돼요.
        </li>
        <li>
          장치와 같은 Wi-Fi에 연결된 컴퓨터나 휴대폰으로 <b>http://dowadream.local/settings</b>를 열어요. 안 열리면 연결할 때 화면에 나온
          장치 주소 뒤에 <b>/settings</b>를 붙여 열어요.
        </li>
        <li>설정 화면의 서버 주소·장치 ID·장치 키 칸에 아래 값을 붙여 넣고 저장해요.</li>
      </ol>
      <CopyRow label="서버 주소" value={url} />
      <CopyRow label="장치 ID" value={id} />
      <CopyRow label="장치 키" value={deviceKey} />
      <button className="btn btn-teal hosp-btn" style={{ marginTop: 12 }} onClick={onDone}>
        다 넣었어요
      </button>
    </div>
  )
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="hosp-copy">
      <span className="note">{label}</span>
      <code>{value}</code>
      <button
        className="admin-link"
        onClick={() =>
          navigator.clipboard?.writeText(value).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? '복사됨' : '복사'}
      </button>
    </div>
  )
}

// ── ③ 한 분 진료 시간 ──

const METHOD_TEXT = {
  MANUAL: '숫자로 적음',
  DAILY: '하루 기록으로 계산',
  FILE: '병원 기록 파일로 계산',
} as const

function ConsultCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const [tab, setTab] = useState<'manual' | 'daily' | 'file' | null>(null)
  const act = useAction(onError)
  const b = data.consultBasis
  const apply = (min: number, basis: ConsultBasis, after?: () => void) => {
    if (!(min >= 1 && min <= 60)) {
      act.setError('한 분 진료 시간은 1~60분이어야 해요. 넣은 값을 다시 확인해 주세요.')
      return
    }
    act.run(
      () => setConsultMinutes(token, h.id, Math.round(min * 10) / 10, basis),
      () => (setTab(null), after?.(), reload()),
    )
  }

  return (
    <Section num="3" title="한 분 진료 시간">
      <div className="hosp-big">{h.avgConsultMin}분</div>
      <div className="note">
        {b
          ? `${b.updatedAt ? dateText(b.updatedAt) + ' ' : ''}${METHOD_TEXT[b.method]}${b.count ? ` · 환자 ${b.count.toLocaleString()}명` : ''}`
          : '아직 기본값이에요.'}
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        예상 시간 = 대기 인원 × 한 분 진료 시간 ÷ 의사 수({h.doctorTotal ?? 1}
        명). 병원 기록으로 맞추면 앱의 예상 시간이 정확해져요.
      </p>
      <div className="hosp-tabs" role="tablist">
        {(
          [
            ['manual', '숫자로 적기'],
            ['daily', '하루 기록으로 계산'],
            ['file', '엑셀·CSV 올리기'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="hosp-chip" onClick={() => setTab(tab === k ? null : k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'manual' && <ManualConsult current={h.avgConsultMin} busy={act.busy} onApply={(m) => apply(m, { method: 'MANUAL' })} />}
      {tab === 'daily' && (
        <DailyConsult
          current={h.avgConsultMin}
          doctors={h.doctorTotal ?? 1}
          busy={act.busy}
          onApply={(m, n) => apply(m, { method: 'DAILY', count: n })}
        />
      )}
      {tab === 'file' && (
        <FileConsult
          current={h.avgConsultMin}
          doctors={h.doctorTotal ?? 1}
          busy={act.busy}
          onApply={(m, basis, after) => apply(m, basis, after)}
        />
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}

function ManualConsult({ current, busy, onApply }: { current: number; busy: boolean; onApply: (min: number) => void }) {
  const [v, setV] = useState(String(current))
  return (
    <div className="hosp-panel admin-inline">
      <input className="admin-input admin-num" type="number" min={1} max={60} step={0.5} value={v} onChange={(e) => setV(e.target.value)} />
      <span>분</span>
      <button className="admin-btn" disabled={busy || v === '' || Number(v) === current} onClick={() => onApply(Number(v))}>
        저장
      </button>
    </div>
  )
}

function DailyConsult({
  current,
  doctors: defaultDoctors,
  busy,
  onApply,
}: {
  current: number
  doctors: number
  busy: boolean
  onApply: (min: number, patients: number) => void
}) {
  const [patients, setPatients] = useState('')
  const [hours, setHours] = useState('')
  const [doctors, setDoctors] = useState(String(defaultDoctors))
  const min = fromDaily(Number(patients), Number(hours) * 60, Number(doctors))
  return (
    <div className="hosp-panel">
      <p className="note">하루(또는 며칠 합계) 기록을 적어 주세요. 진료한 시간은 점심시간을 뺀 시간이에요.</p>
      <div className="hosp-form">
        <label>
          진료한 환자 수
          <input
            className="admin-input"
            type="number"
            min={1}
            value={patients}
            onChange={(e) => setPatients(e.target.value)}
            placeholder="80"
          />
        </label>
        <label>
          진료한 시간(시간)
          <input
            className="admin-input"
            type="number"
            min={0.5}
            step={0.5}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="8"
          />
        </label>
        <label>
          진료한 의사 수
          <input className="admin-input" type="number" min={1} value={doctors} onChange={(e) => setDoctors(e.target.value)} />
        </label>
      </div>
      {min !== null && (
        <Result min={min} current={current} busy={busy} onApply={() => onApply(min, Number(patients))}>
          환자 {Number(patients).toLocaleString()}명 · {hours}시간 · 의사 {doctors}명
        </Result>
      )}
    </div>
  )
}

function Result({
  min,
  current,
  busy,
  onApply,
  children,
}: {
  min: number
  current: number
  busy: boolean
  onApply: () => void
  children?: ReactNode
}) {
  return (
    <div className="hosp-result">
      <div>
        기록으로 보면 한 분 평균 <b className="hosp-em">{min}분</b> (지금 {current}분)
      </div>
      {children && <div className="note">{children}</div>}
      <button className="btn btn-pink hosp-btn" style={{ marginTop: 10 }} disabled={busy || min === current} onClick={onApply}>
        {min === current ? '지금 값과 같아요' : `${min}분으로 바꾸기`}
      </button>
    </div>
  )
}

const FIELDS = [
  ['start', '진료 시작 시각', true],
  ['end', '진료 끝 시각', false],
  ['reception', '접수 시각', false],
  ['date', '날짜', false],
] as const

const COLUMNS_KEY = 'dowadream.hospitalColumns'

/** 같은 칸 이름 파일이면 지난번에 고른 칸 배치를 다시 씀 (이 브라우저에만 저장) */
function savedColumns(headers: string[]): ColumnMap | null {
  try {
    const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? 'null') as {
      headers: string[]
      map: ColumnMap
    } | null
    return saved && saved.headers.join('|') === headers.join('|') ? saved.map : null
  } catch {
    return null
  }
}

/** 엑셀·CSV를 브라우저 안에서만 읽어 첫 시트를 표(행 배열)로. 서버로 보내지 않음 */
async function readTable(file: File): Promise<unknown[][]> {
  const XLSX = await import('xlsx')
  const buf = await file.arrayBuffer()
  let wb
  if (/\.csv$/i.test(file.name)) {
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
    } catch {
      text = new TextDecoder('euc-kr').decode(buf) // 한글 윈도우에서 저장한 CSV
    }
    wb = XLSX.read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: true })
  } else {
    wb = XLSX.read(buf, { type: 'array' })
  }
  const ws = wb.Sheets[wb.SheetNames[0]]
  return ws
    ? XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        raw: true,
        defval: '',
      })
    : []
}

function FileConsult({
  current,
  doctors: defaultDoctors,
  busy,
  onApply,
}: {
  current: number
  doctors: number
  busy: boolean
  onApply: (min: number, basis: ConsultBasis, after: () => void) => void
}) {
  const [table, setTable] = useState<{
    name: string
    headers: string[]
    rows: unknown[][]
  } | null>(null)
  const [map, setMap] = useState<ColumnMap>({})
  const [doctors, setDoctors] = useState(String(defaultDoctors))
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setReading(true)
    try {
      const all = await readTable(file)
      const headerIdx = all.findIndex((r) => r.filter((c) => String(c).trim()).length >= 2)
      if (headerIdx < 0) throw new Error('empty')
      const headers = all[headerIdx].map((c) => String(c).trim())
      setTable({ name: file.name, headers, rows: all.slice(headerIdx + 1) })
      setMap(savedColumns(headers) ?? guessColumns(headers))
    } catch {
      setTable(null)
      setError('파일을 읽지 못했어요. .xlsx, .xls, .csv 파일인지, 첫 시트에 표가 있는지 확인해 주세요.')
    } finally {
      setReading(false)
    }
  }

  const result = table && map.start !== undefined ? computeFromRows(table.rows, map, Number(doctors)) : null

  return (
    <div className="hosp-panel">
      <p className="note">
        병원 프로그램에서 내려받은 진료 기록(.xlsx, .xls, .csv)을 올려 주세요.{' '}
        <b>파일은 이 컴퓨터 안에서만 읽고, 서버에는 계산된 숫자만 보내요.</b>
      </p>
      <label className="btn btn-tline hosp-btn hosp-file">
        {reading ? '읽는 중…' : table ? `다른 파일 고르기 (${table.name})` : '파일 고르기'}
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
      </label>
      {error && <div className="form-err">{error}</div>}

      {table && (
        <>
          <b style={{ display: 'block', marginTop: 14 }}>어느 칸인지 골라 주세요</b>
          <div className="hosp-form">
            {FIELDS.map(([key, label, required]) => (
              <label key={key}>
                {label}
                {required ? '' : ' (있으면)'}
                <select
                  className="admin-input"
                  value={map[key] ?? ''}
                  onChange={(e) =>
                    setMap({
                      ...map,
                      [key]: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                >
                  <option value="">{required ? '골라 주세요' : '없음'}</option>
                  {table.headers.map((hd, i) => (
                    <option key={i} value={i}>
                      {hd || `${i + 1}번째 칸`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {map.end === undefined && (
              <label>
                진료한 의사 수
                <input className="admin-input" type="number" min={1} value={doctors} onChange={(e) => setDoctors(e.target.value)} />
              </label>
            )}
          </div>
          <div
            className="admin-table-wrap"
            style={{
              marginTop: 10,
              boxShadow: 'none',
              border: '1px solid var(--line)',
            }}
          >
            <table className="admin-table" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  {table.headers.map((hd, i) => (
                    <th key={i}>{hd}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.slice(0, 3).map((r, ri) => (
                  <tr key={ri}>
                    {table.headers.map((_, i) => (
                      <td key={i}>{String(r[i] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">처음 3줄만 보여요. 엑셀 시각은 숫자로 보일 수 있어요.</p>

          {result &&
            (result.avgConsultMin === null ? (
              <div className="form-err">
                {result.noDate
                  ? '진료 시작 시각만으로 계산하려면 날짜가 필요해요. 날짜 칸을 골라 주시거나 "하루 기록으로 계산"을 써 주세요.'
                  : '고른 칸으로는 계산할 수 있는 줄이 없어요. 칸을 다시 골라 주세요.'}
              </div>
            ) : (
              <Result
                min={result.avgConsultMin}
                current={current}
                busy={busy}
                onApply={() =>
                  onApply(
                    result.avgConsultMin!,
                    {
                      method: 'FILE',
                      count: result.count,
                      from: result.from,
                      to: result.to,
                    },
                    () => localStorage.setItem(COLUMNS_KEY, JSON.stringify({ headers: table.headers, map })),
                  )
                }
              >
                환자 {result.count.toLocaleString()}명
                {result.from && ` · ${result.from}${result.to !== result.from ? ` ~ ${result.to}` : ''}`}
                {result.skipped > 0 && ` · 계산에 못 쓴 ${result.skipped}줄(못 읽은 시각, 0분·3시간 넘는 진료, 환자 한 명뿐인 날)은 뺐어요`}
                {result.actualWaitMin !== null && (
                  <>
                    <br />
                    참고: 접수부터 진료 시작까지 실제 평균 {result.actualWaitMin}분 기다렸어요 (저장 안 함)
                  </>
                )}
              </Result>
            ))}
        </>
      )}
    </div>
  )
}
