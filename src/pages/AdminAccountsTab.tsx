import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  changeAdminPassword,
  createAdminAccount,
  deleteAdminAccount,
  fetchAdminAccounts,
  fetchAdminHospitals,
  type AdminAccount,
} from '../api/admin'
import { errorMessage } from '../api/client'
import { ErrorState, LoadingState } from '../components/Screen'

type Props = { token: string; onError: (e: unknown) => void }

/** 병원별 운영자 계정 (12/7 회의). 전체 관리자만 보임. 병원 계정은 자기 병원 대기 인원·평균 진료시간만 바꿀 수 있다 */
export default function AdminAccountsTab({ token, onError }: Props) {
  const accounts = useQuery({
    queryKey: ['admin', 'accounts', token],
    queryFn: () => fetchAdminAccounts(token).catch((e) => (onError(e), Promise.reject(e))),
  })

  return (
    <>
      <p className="note" style={{ margin: '0 0 12px' }}>
        병원 직원에게 줄 계정을 만들어요. 병원 계정으로 들어오면 그 병원 한 곳의 대기 인원·평균 진료시간만 보이고 바꿀 수 있어요. 회원·계정
        관리는 전체 관리자만 할 수 있어요.
      </p>
      <NewAccount token={token} onError={onError} onSaved={() => accounts.refetch()} />
      {accounts.isPending ? (
        <LoadingState />
      ) : accounts.isError ? (
        <ErrorState message={errorMessage(accounts.error)} onRetry={() => void accounts.refetch()} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>아이디</th>
                <th>맡은 병원</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.data.map((a) => (
                <AccountRow key={a.id} a={a} token={token} onError={onError} onSaved={() => accounts.refetch()} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function NewAccount({ token, onError, onSaved }: Props & { onSaved: () => void }) {
  const [q, setQ] = useState('')
  const [hospitalId, setHospitalId] = useState<number | null>(null)
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const hospitals = useQuery({
    queryKey: ['admin', 'hospitals', token],
    queryFn: () => fetchAdminHospitals(token, ''),
  })
  const matches = q.trim() ? (hospitals.data ?? []).filter((h) => h.name.includes(q.trim())).slice(0, 8) : []
  const picked = hospitals.data?.find((h) => h.id === hospitalId)

  const submit = async () => {
    if (!hospitalId) return
    setBusy(true)
    setMsg(null)
    try {
      const a = await createAdminAccount(token, loginId, password, hospitalId)
      setMsg({ ok: true, text: `${a.hospitalName} 계정 ${a.loginId}을(를) 만들었어요. 비밀번호를 직원에게 따로 전해 주세요.` })
      setLoginId('')
      setPassword('')
      onSaved()
    } catch (e) {
      onError(e)
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <b>병원 계정 만들기</b>
      <div className="admin-tools" style={{ marginTop: 10 }}>
        {picked ? (
          <span className="admin-inline">
            <b>{picked.name}</b>
            <button className="admin-link" onClick={() => setHospitalId(null)}>
              다른 병원
            </button>
          </span>
        ) : (
          <div style={{ position: 'relative', flex: 1, maxWidth: 360 }}>
            <input
              className="admin-input"
              style={{ width: '100%' }}
              placeholder="병원 이름으로 찾기"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {matches.length > 0 && (
              <div className="admin-pick">
                {matches.map((h) => (
                  <button key={h.id} onClick={() => (setHospitalId(h.id), setQ(''))}>
                    {h.name} <span className="note">{h.address ?? ''}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <input
          className="admin-input"
          placeholder="아이디 (영문·숫자 4~20자)"
          value={loginId}
          onChange={(e) => setLoginId(e.target.value)}
        />
        <input
          className="admin-input"
          type="password"
          placeholder="비밀번호 (8자 이상)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
        <button className="admin-btn" disabled={busy || !hospitalId || loginId.length < 4 || password.length < 8} onClick={submit}>
          만들기
        </button>
      </div>
      {msg && <div className={msg.ok ? 'form-ok' : 'form-err'}>{msg.text}</div>}
    </div>
  )
}

function AccountRow({ a, token, onError, onSaved }: Props & { a: AdminAccount; onSaved: () => void }) {
  const [password, setPassword] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await action()
      setEditing(false)
      setPassword('')
      setMsg({ ok: true, text: done })
      onSaved()
    } catch (e) {
      onError(e)
      setMsg({ ok: false, text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    if (window.confirm(`${a.hospitalName} 계정 ${a.loginId}을(를) 지울까요?`)) run(() => deleteAdminAccount(token, a.id), '지웠어요.')
  }

  return (
    <tr>
      <td>
        <b>{a.loginId}</b>
      </td>
      <td>{a.hospitalId ? a.hospitalName : <span className="pill pill-blush">전체 관리자</span>}</td>
      <td>
        {a.hospitalId ? (
          editing ? (
            <div className="admin-inline">
              <input
                className="admin-input"
                type="password"
                placeholder="새 비밀번호 (8자 이상)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button
                className="admin-btn"
                disabled={busy || password.length < 8}
                onClick={() => run(() => changeAdminPassword(token, a.id, password), '비밀번호를 바꿨어요.')}
              >
                저장
              </button>
              <button className="admin-link" onClick={() => setEditing(false)}>
                취소
              </button>
            </div>
          ) : (
            <div className="admin-inline">
              <button className="admin-link" onClick={() => setEditing(true)}>
                비밀번호 바꾸기
              </button>
              <button className="admin-link admin-danger" disabled={busy} onClick={remove}>
                지우기
              </button>
            </div>
          )
        ) : (
          <span className="note">서버 설정(.env)에서 바꿔요</span>
        )}
        {msg && <div className={msg.ok ? 'form-ok' : 'form-err'}>{msg.text}</div>}
      </td>
    </tr>
  )
}
