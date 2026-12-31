import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchAdminMembers, renameMember, withdrawMember, type AdminMember } from '../../api/admin'
import { errorMessage } from '../../api/client'
import { ErrorState, LoadingState } from '../../components/Screen'
import { useAction } from '../../lib/useAction'
import Stat from './Stat'
import { reporting, type TabProps } from './adminSession'

const PROVIDER_NAMES = { LOCAL: '아이디', KAKAO: '카카오', NAVER: '네이버', GOOGLE: '구글' } as const

const dateText = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'

/** 회원 */
export default function MembersTab({ token, onError }: TabProps) {
  const [q, setQ] = useState('')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [today] = useState(() => new Date().toDateString())
  const query = useQuery({
    queryKey: ['admin', 'members', token, includeDeleted],
    queryFn: () => reporting(fetchAdminMembers(token, '', includeDeleted), onError),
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
  const act = useAction(onError)
  const run = (action: () => Promise<unknown>) => act.run(action, () => (setEditing(false), onSaved()))
  const { busy, error } = act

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
