import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../../api/client'
import { CREDIT_NAMES, doneHelpRequest, fetchMyActivities, giveUpHelpRequest, type HelpRequest, type SchoolLevel } from '../../api/help'
import { ConfirmModal } from '../../components/Overlay'
import { ErrorState, LoadingState } from '../../components/Screen'
import { mobileOS, naverRouteUrl, naverWebRouteUrl } from '../../lib/format'
import MeetInfo from './MeetInfo'
import ReportButton from './ReportButton'
import StatusPill from './StatusPill'

export default function Activities({ token, schoolLevel, onFind }: { token: string; schoolLevel: SchoolLevel; onFind: () => void }) {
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
            <MeetInfo r={r} />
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
