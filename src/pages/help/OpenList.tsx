import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { acceptHelpRequest, fetchOpenHelpRequests, meetText, type HelpRequest } from '../../api/help'
import { ConfirmModal } from '../../components/Overlay'
import { ErrorState, LoadingState } from '../../components/Screen'
import { formatDistance } from '../../lib/format'
import { useLocation } from '../../lib/location'
import MeetInfo from './MeetInfo'

export default function OpenList({ token, onAccepted }: { token: string; onAccepted: () => void }) {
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
          <MeetInfo r={r} />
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
