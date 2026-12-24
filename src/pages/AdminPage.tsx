import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import {
  adminLogin,
  fetchAdminHospitals,
  fetchAdminMe,
  fetchAdminMembers,
  renameMember,
  setConsultMinutes,
  setHospitalWaiting,
  withdrawMember,
  type AdminHospital,
  type AdminMember,
} from '../api/admin'
import { ApiError, errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { ErrorState, LoadingState } from '../components/Screen'
import { timeAgo } from '../lib/format'
import AdminAccountsTab from './AdminAccountsTab'
import { AdminDocsTab, AdminHelpTab } from './AdminHelpTab'
import { KEYS, useStored } from '../lib/storage'

const PROVIDER_NAMES = { LOCAL: '아이디', KAKAO: '카카오', NAVER: '네이버', GOOGLE: '구글' } as const
const SOURCE_NAMES = { ADMIN: '직원 입력', SENSOR: '장치', HOSPITAL: '병원 안내' } as const

const dateText = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'

type Tab = 'hospitals' | 'members' | 'help' | 'docs' | 'accounts'

/**
 * 관리자 페이지: 운영자 로그인 → 병원 대기시간 / 회원 / 생활 도움 / 문서 쉽게 보기 / 운영자 계정.
 * 병원 계정(병원 직원)으로 들어오면 자기 병원 대기시간만 보임.
 */
export default function AdminPage() {
  const [token, setToken] = useStored(KEYS.adminToken)
  if (!token) return <AdminLogin onLogin={setToken} />
  return <AdminHome token={token} logout={() => setToken(null)} />
}

function AdminHome({ token, logout }: { token: string; logout: () => void }) {
  const [tab, setTab] = useState<Tab>('hospitals')
  /** 토큰이 만료(12시간)되거나 계정이 지워지면 로그인 화면으로 */
  const onError = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout()
  }
  const me = useQuery({
    queryKey: ['admin', 'me', token],
    queryFn: () => fetchAdminMe(token).catch((e) => (onError(e), Promise.reject(e))),
  })
  const isSuper = me.data ? me.data.hospitalId === null : false
  const tabs: [Tab, string][] = [
    ['hospitals', '병원 대기시간'],
    ['members', '회원'],
    ['help', '생활 도움'],
    ['docs', '문서 쉽게 보기'],
    ['accounts', '운영자 계정'],
  ]
  const shown = tab
  // 병원 계정은 병원 전용 페이지로 (12/18)
  if (me.data && !isSuper) return <Navigate to="/hospital" replace />

  return (
    <div className="admin">
      <header className="admin-head">
        <div className="brand">
          <Icon name="logo" size={30} height={28} />
          도와드림 <span className="pill pill-blush">{me.data?.hospitalName ?? '운영자'}</span>
        </div>
        <nav className="admin-tabs">
          {tabs.map(([key, label]) => (
            <button key={key} aria-pressed={shown === key} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="admin-link" onClick={logout}>
          {me.data ? `${me.data.loginId} 로그아웃` : '로그아웃'}
        </button>
      </header>
      <main className="admin-main">
        {me.isPending ? (
          <LoadingState />
        ) : me.isError ? (
          <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
        ) : shown === 'hospitals' ? (
          <HospitalsTab token={token} onError={onError} />
        ) : shown === 'members' ? (
          <MembersTab token={token} onError={onError} />
        ) : shown === 'help' ? (
          <AdminHelpTab token={token} onError={onError} />
        ) : shown === 'docs' ? (
          <AdminDocsTab token={token} onError={onError} />
        ) : (
          <AdminAccountsTab token={token} onError={onError} />
        )}
      </main>
    </div>
  )
}

function AdminLogin({ onLogin }: { onLogin: (token: string) => void }) {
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
          도와드림 <span className="pill pill-blush">운영자</span>
        </div>
        <p className="muted" style={{ textAlign: 'center', margin: '8px 0 4px', fontWeight: 600 }}>
          운영자 계정으로만 들어올 수 있어요.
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

type TabProps = { token: string; onError: (e: unknown) => void }

// ── 병원 대기시간 ──

function HospitalsTab({ token, onError }: TabProps) {
  const [q, setQ] = useState('')
  const [onlyShown, setOnlyShown] = useState(false)
  const query = useQuery({
    queryKey: ['admin', 'hospitals', token],
    queryFn: () => fetchAdminHospitals(token, '').catch((e) => (onError(e), Promise.reject(e))),
    refetchInterval: 60_000, // 직원 입력은 30분, 장치 값은 3분 뒤 사라지므로 1분마다 새로
  })
  const all = query.data ?? []
  const rows = all.filter((h) => h.name.includes(q.trim()) && (!onlyShown || h.waiting))

  return (
    <>
      <div className="admin-stats">
        <Stat label="노원구 병원" value={`${all.length}곳`} />
        <Stat label="지금 앱에 대기 정보가 보이는 곳" value={`${all.filter((h) => h.waiting).length}곳`} />
        <Stat label="직원 입력" value={`${all.filter((h) => h.waiting?.source === 'ADMIN').length}곳`} />
        <Stat label="장치" value={`${all.filter((h) => h.waiting?.source === 'SENSOR').length}곳`} />
      </div>
      <p className="note" style={{ margin: '0 0 12px' }}>
        직원이 넣은 대기 인원은 30분 동안 앱에 보이고, 그 뒤엔 장치 값이나 "정보 없음"으로 돌아가요. 예상 시간 = 대기 인원 × 평균 진료시간 ÷
        의사 수 (5분 단위 올림).
      </p>
      <div className="admin-tools">
        <input className="admin-input" placeholder="병원 이름으로 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="admin-check">
          <input type="checkbox" checked={onlyShown} onChange={(e) => setOnlyShown(e.target.checked)} />
          대기 정보가 보이는 곳만
        </label>
      </div>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>병원</th>
                <th>의사</th>
                <th>지금 앱에 보이는 값</th>
                <th>대기 인원 입력</th>
                <th>평균 진료(분)</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 200).map((h) => (
                <HospitalRow key={h.id} h={h} token={token} onError={onError} onSaved={() => query.refetch()} />
              ))}
            </tbody>
          </table>
          {rows.length > 200 && (
            <p className="note" style={{ padding: 12 }}>
              {rows.length}곳 중 200곳만 보여요. 이름으로 찾아 주세요.
            </p>
          )}
          {rows.length === 0 && <div className="state">맞는 병원이 없어요.</div>}
        </div>
      )}
    </>
  )
}

function HospitalRow({ h, token, onError, onSaved }: TabProps & { h: AdminHospital; onSaved: () => void }) {
  const [people, setPeople] = useState('')
  const [minutes, setMinutes] = useState(String(h.avgConsultMin))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setPeople('')
      onSaved()
    } catch (e) {
      onError(e)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const w = h.waiting
  return (
    <tr>
      <td>
        <b>{h.name}</b>
        <div className="note">
          {h.typeName ?? ''} {h.address ?? ''}
        </div>
        <Link className="admin-link" to={`/hospital?id=${h.id}`}>
          병원 페이지 열기
        </Link>
      </td>
      <td>{h.doctorTotal ?? '-'}</td>
      <td>
        {w ? (
          <>
            <b>
              {w.people !== null && `${w.people}명 · `}약 {w.minutes}분
            </b>
            <div className="note">
              {SOURCE_NAMES[w.source]} · {timeAgo(w.updatedAt)}
            </div>
          </>
        ) : (
          <span className="muted">정보 없음</span>
        )}
        {h.sensorWaiting !== null && w?.source !== 'SENSOR' && h.sensorUpdatedAt && (
          <div className="note">
            장치 마지막 값 {h.sensorWaiting}명 ({timeAgo(h.sensorUpdatedAt)})
          </div>
        )}
      </td>
      <td>
        <div className="admin-inline">
          <input
            className="admin-input admin-num"
            type="number"
            min={0}
            max={200}
            placeholder="명"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
          <button
            className="admin-btn"
            disabled={busy || people === ''}
            onClick={() => run(() => setHospitalWaiting(token, h.id, Number(people)))}
          >
            저장
          </button>
          {h.adminWaiting !== null && (
            <button className="admin-link" disabled={busy} onClick={() => run(() => setHospitalWaiting(token, h.id, null))}>
              지우기
            </button>
          )}
        </div>
        {error && <div className="form-err">{error}</div>}
      </td>
      <td>
        <div className="admin-inline">
          <input
            className="admin-input admin-num"
            type="number"
            min={1}
            max={60}
            step={0.5}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
          {Number(minutes) !== h.avgConsultMin && (
            <button
              className="admin-btn"
              disabled={busy || minutes === ''}
              onClick={() => run(() => setConsultMinutes(token, h.id, Number(minutes)))}
            >
              저장
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}

// ── 회원 ──

function MembersTab({ token, onError }: TabProps) {
  const [q, setQ] = useState('')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [today] = useState(() => new Date().toDateString())
  const query = useQuery({
    queryKey: ['admin', 'members', token, includeDeleted],
    queryFn: () => fetchAdminMembers(token, '', includeDeleted).catch((e) => (onError(e), Promise.reject(e))),
  })
  const all = query.data ?? []
  const keyword = q.trim().toLowerCase()
  const rows = all.filter(
    (m) => !keyword || m.nickname.toLowerCase().includes(keyword) || m.loginId?.includes(keyword) || m.email?.includes(keyword),
  )
  const active = all.filter((m) => !m.deletedAt)

  return (
    <>
      <div className="admin-stats">
        <Stat label="회원" value={`${active.length}명`} />
        <Stat label="오늘 가입" value={`${active.filter((m) => new Date(m.createdAt).toDateString() === today).length}명`} />
        {(['LOCAL', 'KAKAO', 'NAVER', 'GOOGLE'] as const).map((p) => (
          <Stat key={p} label={PROVIDER_NAMES[p]} value={`${active.filter((m) => m.provider === p).length}명`} />
        ))}
      </div>
      <div className="admin-tools">
        <input className="admin-input" placeholder="닉네임·아이디·이메일로 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="admin-check">
          <input type="checkbox" checked={includeDeleted} onChange={(e) => setIncludeDeleted(e.target.checked)} />
          탈퇴 회원도 보기
        </label>
      </div>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>닉네임</th>
                <th>가입 방법</th>
                <th>아이디 · 이메일</th>
                <th>가입</th>
                <th>최근 접속</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <MemberRow key={m.id} m={m} token={token} onError={onError} onSaved={() => query.refetch()} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <div className="state">맞는 회원이 없어요.</div>}
        </div>
      )}
    </>
  )
}

function MemberRow({ m, token, onError, onSaved }: TabProps & { m: AdminMember; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState(m.nickname)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setEditing(false)
      onSaved()
    } catch (e) {
      onError(e)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const withdraw = () => {
    if (window.confirm(`${m.nickname} 회원을 탈퇴 처리할까요? 되돌릴 수 없어요.`)) run(() => withdrawMember(token, m.id))
  }

  return (
    <tr className={m.deletedAt ? 'admin-dim' : undefined}>
      <td>
        {editing ? (
          <div className="admin-inline">
            <input className="admin-input" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} />
            <button
              className="admin-btn"
              disabled={busy || !nickname.trim()}
              onClick={() => run(() => renameMember(token, m.id, nickname))}
            >
              저장
            </button>
            <button className="admin-link" onClick={() => (setEditing(false), setNickname(m.nickname))}>
              취소
            </button>
          </div>
        ) : (
          <b>{m.nickname}</b>
        )}
        {error && <div className="form-err">{error}</div>}
      </td>
      <td>{PROVIDER_NAMES[m.provider]}</td>
      <td>
        {m.loginId ?? '-'}
        {m.email && <div className="note">{m.email}</div>}
      </td>
      <td>{dateText(m.createdAt)}</td>
      <td>{m.deletedAt ? `탈퇴 ${dateText(m.deletedAt)}` : dateText(m.lastSeenAt)}</td>
      <td>
        {!m.deletedAt && !editing && (
          <div className="admin-inline">
            <button className="admin-link" onClick={() => setEditing(true)}>
              닉네임 고치기
            </button>
            <button className="admin-link admin-danger" disabled={busy} onClick={withdraw}>
              탈퇴 처리
            </button>
          </div>
        )}
      </td>
    </tr>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="admin-stat">
      <div className="note">{label}</div>
      <b>{value}</b>
    </div>
  )
}
