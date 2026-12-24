import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchDocumentStats } from '../api/admin'
import { errorMessage } from '../api/client'
import { ErrorState, LoadingState } from '../components/Screen'
import {
  adminAssignHelp,
  adminCancelHelp,
  adminConfirmHelp,
  adminHandleReport,
  adminSetHelper,
  fetchAdminHelpReports,
  fetchAdminHelpRequests,
  fetchAdminHelpStudents,
  meetText,
  SCHOOL_LEVELS,
  STATUS_NAMES,
  type HelpReport,
  type HelpRequest,
  type HelpStatus,
  type HelpStudent,
} from '../api/help'

type Props = { token: string; onError: (e: unknown) => void }

const FILTERS: [HelpStatus | 'ALL', string][] = [
  ['ALL', '전체'],
  ['OPEN', '학생 찾는 중'],
  ['MATCHED', '연결됨'],
  ['DONE', '확인 기다림'],
  ['CONFIRMED', '확인됨'],
  ['CANCELED', '취소'],
]

/** 생활 도움 요청·학생 봉사 관리 (12/7 회의: 생활도움 요청도 관리자 페이지 필요) */
export function AdminHelpTab({ token, onError }: Props) {
  const [filter, setFilter] = useState<HelpStatus | 'ALL'>('ALL')
  const requests = useQuery({
    queryKey: ['admin', 'help', token],
    queryFn: () => fetchAdminHelpRequests(token).catch((e) => (onError(e), Promise.reject(e))),
    refetchInterval: 60_000,
  })
  const students = useQuery({ queryKey: ['admin', 'help-students', token], queryFn: () => fetchAdminHelpStudents(token) })
  const reports = useQuery({ queryKey: ['admin', 'help-reports', token], queryFn: () => fetchAdminHelpReports(token), refetchInterval: 60_000 })
  const all = requests.data ?? []
  const pending = (students.data ?? []).filter((s) => s.helperStatus === 'PENDING').length
  const openReports = (reports.data ?? []).filter((p) => !p.handledAt).length
  const rows = filter === 'ALL' ? all : all.filter((r) => r.status === filter)
  const refresh = () => {
    requests.refetch()
    students.refetch()
    reports.refetch()
  }

  return (
    <>
      <div className="admin-stats">
        <Stat label="학생 찾는 중" value={`${all.filter((r) => r.status === 'OPEN').length}건`} />
        <Stat label="연결됨" value={`${all.filter((r) => r.status === 'MATCHED').length}건`} />
        <Stat label="확인 기다림" value={`${all.filter((r) => r.status === 'DONE').length}건`} />
        <Stat label="승인 기다림" value={`${pending}명`} />
        <Stat label="새 신고" value={`${openReports}건`} />
        <Stat label="학생 봉사자" value={`${students.data?.length ?? 0}명`} />
        <Stat label="확인된 봉사 시간" value={`${(students.data ?? []).reduce((s, x) => s + Number(x.totalHours), 0)}시간`} />
      </div>
      <p className="note" style={{ margin: '0 0 12px' }}>
        어르신이 시간·장소를 정해 요청하면 승인된 학생이 수락해요. 학생은 신분을 확인한 뒤에 승인해 주세요. 아무도 수락하지 않으면 학생을 직접 연결하세요. 학생이 도움을 마치면
        활동을 확인하고 시간을 넣어 주세요. 확인된 활동은 학생이 확인서로 출력해요.
      </p>
      <div className="admin-tools">
        <nav className="admin-tabs">
          {FILTERS.map(([key, label]) => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </nav>
      </div>
      {requests.isPending ? (
        <LoadingState />
      ) : requests.isError ? (
        <ErrorState message={errorMessage(requests.error)} onRetry={() => void requests.refetch()} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>만날 때·곳</th>
                <th>도움</th>
                <th>어르신</th>
                <th>학생</th>
                <th>상태·처리</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <HelpRow key={r.id} r={r} students={(students.data ?? []).filter((s) => s.helperStatus === 'APPROVED')} token={token} onError={onError} onSaved={refresh} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <div className="state">요청이 없어요.</div>}
        </div>
      )}
      <h3 className="sec-h">신고</h3>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>신고한 때</th>
              <th>이유</th>
              <th>신고한 사람</th>
              <th>도움</th>
              <th>처리</th>
            </tr>
          </thead>
          <tbody>
            {(reports.data ?? []).map((p) => (
              <ReportRow key={p.id} p={p} token={token} onError={onError} onSaved={refresh} />
            ))}
          </tbody>
        </table>
        {reports.isError ? (
          <ErrorState message={errorMessage(reports.error)} onRetry={() => void reports.refetch()} />
        ) : (
          reports.data?.length === 0 && <div className="state">신고가 없어요.</div>
        )}
      </div>
      <h3 className="sec-h">학생 봉사자</h3>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>이름</th>
              <th>학교</th>
              <th>진행 중</th>
              <th>확인된 활동</th>
              <th>확인된 시간</th>
              <th>승인</th>
            </tr>
          </thead>
          <tbody>
            {(students.data ?? []).map((s) => (
              <tr key={s.id}>
                <td>
                  <b>{s.nickname}</b>
                </td>
                <td>
                  {s.schoolName} {s.schoolLevel && <span className="note">({SCHOOL_LEVELS[s.schoolLevel]})</span>}
                </td>
                <td>{s.active}건</td>
                <td>{s.confirmed}건</td>
                <td>{s.totalHours}시간</td>
                <td>
                  <HelperActions s={s} token={token} onError={onError} onSaved={refresh} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {students.data?.length === 0 && <div className="state">아직 등록한 학생이 없어요.</div>}
      </div>
    </>
  )
}

/** 버튼 하나를 누르는 동안의 상태와 오류 */
function useAction(onError: (e: unknown) => void, onSaved: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onSaved()
    } catch (e) {
      onError(e)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

const HELPER_STATUS_NAMES = { PENDING: '승인 기다림', APPROVED: '승인됨', BLOCKED: '막음' }

function HelperActions({ s, token, onError, onSaved }: Props & { s: HelpStudent; onSaved: () => void }) {
  const { busy, error, run } = useAction(onError, onSaved)
  return (
    <>
      <b>{HELPER_STATUS_NAMES[s.helperStatus]}</b>
      <div className="admin-inline" style={{ marginTop: 6 }}>
        {s.helperStatus !== 'APPROVED' && (
          <button
            className="admin-btn"
            disabled={busy}
            onClick={() => window.confirm(`${s.nickname} 학생의 신분을 확인했나요? 승인하면 어르신 요청을 보고 수락할 수 있어요.`) && run(() => adminSetHelper(token, s.id, 'approve'))}
          >
            승인
          </button>
        )}
        {s.helperStatus !== 'BLOCKED' && (
          <button
            className="admin-link admin-danger"
            disabled={busy}
            onClick={() => window.confirm(`${s.nickname} 학생을 막을까요? 약속한 도움은 다른 학생을 기다리게 돼요.`) && run(() => adminSetHelper(token, s.id, 'block'))}
          >
            막기
          </button>
        )}
      </div>
      {error && <div className="form-err">{error}</div>}
    </>
  )
}

function ReportRow({ p, token, onError, onSaved }: Props & { p: HelpReport; onSaved: () => void }) {
  const { busy, error, run } = useAction(onError, onSaved)
  const r = p.request
  return (
    <tr className={p.handledAt ? 'admin-dim' : undefined}>
      <td>{meetText(p.createdAt)}</td>
      <td>
        <b>{p.reasonName}</b>
      </td>
      <td>{p.reporterRole === 'ELDER' ? `어르신 (${r.requesterName ?? '-'})` : '학생'}</td>
      <td>
        {r.kindName} · {meetText(r.meetAt)}
        <div className="note">
          어르신 {r.requesterName ?? '-'} · 학생 {r.helper?.nickname ?? '-'}
        </div>
      </td>
      <td>
        {p.handledAt ? (
          '확인함'
        ) : (
          <button className="admin-btn" disabled={busy} onClick={() => run(() => adminHandleReport(token, p.id))}>
            확인함으로 바꾸기
          </button>
        )}
        {error && <div className="form-err">{error}</div>}
      </td>
    </tr>
  )
}

function HelpRow({ r, students, token, onError, onSaved }: Props & { r: HelpRequest; students: HelpStudent[]; onSaved: () => void }) {
  const [helperId, setHelperId] = useState('')
  const [hours, setHours] = useState('2')
  const { busy, error, run } = useAction(onError, onSaved)
  const open = r.status === 'OPEN' || r.status === 'MATCHED'

  return (
    <tr className={r.status === 'CANCELED' ? 'admin-dim' : undefined}>
      <td>
        <b>{meetText(r.meetAt)}</b>
        <div className="note">{r.place}</div>
      </td>
      <td>
        {r.kindName}
        {r.memo && <div className="note">{r.memo}</div>}
      </td>
      <td>
        {r.requesterName}
        {r.contact && <div className="note">{r.contact}</div>}
      </td>
      <td>
        {r.helper ? (
          <>
            {r.helper.nickname}
            <div className="note">{r.helper.schoolName}</div>
          </>
        ) : (
          <span className="muted">-</span>
        )}
        {open && (
          <div className="admin-inline" style={{ marginTop: 6 }}>
            <select className="admin-input" value={helperId} onChange={(e) => setHelperId(e.target.value)}>
              <option value="">학생 고르기</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nickname} ({s.schoolName})
                </option>
              ))}
            </select>
            <button
              className="admin-btn"
              disabled={busy || !helperId}
              onClick={() => run(() => adminAssignHelp(token, r.id, Number(helperId)))}
            >
              연결
            </button>
          </div>
        )}
      </td>
      <td>
        <b>{STATUS_NAMES[r.status]}</b>
        {r.status === 'CONFIRMED' && <div className="note">{r.hours}시간 인정</div>}
        {(r.status === 'MATCHED' || r.status === 'DONE') && (
          <div className="admin-inline" style={{ marginTop: 6 }}>
            <input
              className="admin-input admin-num"
              type="number"
              min={0.5}
              max={8}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
            시간
            <button className="admin-btn" disabled={busy || !hours} onClick={() => run(() => adminConfirmHelp(token, r.id, Number(hours)))}>
              활동 확인
            </button>
          </div>
        )}
        {r.status !== 'CONFIRMED' && r.status !== 'CANCELED' && (
          <button
            className="admin-link admin-danger"
            disabled={busy}
            onClick={() => window.confirm('이 요청을 취소할까요?') && run(() => adminCancelHelp(token, r.id))}
          >
            요청 취소
          </button>
        )}
        {error && <div className="form-err">{error}</div>}
      </td>
    </tr>
  )
}

/** 문서 쉽게 보기 사용 현황 (12/7 회의: 문서 요약 페이지도 운영자 페이지). 문서 내용은 저장하지 않아 횟수·시간만 */
export function AdminDocsTab({ token, onError }: Props) {
  const stats = useQuery({
    queryKey: ['admin', 'docs', token],
    queryFn: () => fetchDocumentStats(token).catch((e) => (onError(e), Promise.reject(e))),
    refetchInterval: 60_000,
  })
  if (stats.isPending) return <LoadingState />
  if (stats.isError) return <ErrorState message={errorMessage(stats.error)} onRetry={() => void stats.refetch()} />
  const d = stats.data
  const today = d.days[0]
  const sum = (k: 'text' | 'image' | 'failed') => d.days.reduce((s, x) => s + x[k], 0)
  const max = Math.max(1, ...d.days.map((x) => x.text + x.image))

  return (
    <>
      <div className="admin-stats">
        <Stat label="맥미니 AI" value={d.aiAvailable ? '켜짐' : '꺼짐'} />
        <Stat label="오늘 풀이" value={`${today.text + today.image}번`} />
        <Stat label="14일 풀이" value={`${sum('text') + sum('image')}번`} />
        <Stat label="14일 사진 풀이" value={`${sum('image')}번`} />
        <Stat label="14일 실패" value={`${sum('failed')}번`} />
        <Stat label="14일 쓴 회원" value={`${d.members14d}명`} />
      </div>
      <p className="note" style={{ margin: '0 0 12px' }}>
        문서 사진과 글자는 요약에만 쓰고 저장하지 않아서, 여기서는 횟수·걸린 시간·실패만 볼 수 있어요. 회원 한 명은 1시간에 {d.limitPerHour}
        번까지 쓸 수 있어요.
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>날짜</th>
              <th>글자 풀이</th>
              <th>사진 풀이</th>
              <th>실패</th>
              <th>평균 걸린 시간</th>
              <th style={{ width: '30%' }} />
            </tr>
          </thead>
          <tbody>
            {d.days.map((x) => (
              <tr key={x.date}>
                <td>{x.date}</td>
                <td>{x.text}</td>
                <td>{x.image}</td>
                <td className={x.failed ? 'admin-danger' : undefined}>{x.failed}</td>
                <td>{x.avgSeconds !== null ? `${x.avgSeconds}초` : '-'}</td>
                <td>
                  <div className="admin-bar">
                    <i style={{ width: `${((x.text + x.image) / max) * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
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
