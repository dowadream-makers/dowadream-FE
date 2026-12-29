import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { errorMessage } from '../../api/client'
import { cancelHelpRequest, fetchMyHelpRequests, meetText, type HelpRequest } from '../../api/help'
import Icon from '../../components/Icon'
import { ConfirmModal } from '../../components/Overlay'
import { ErrorState, LoadingState } from '../../components/Screen'
import { useAction } from '../../lib/useAction'
import MeetInfo from './MeetInfo'
import ReportButton from './ReportButton'
import RequestForm from './RequestForm'
import StatusPill from './StatusPill'

/** footer(역할 바꾸기)는 요청을 쓰는 동안 숨김 */
export default function ElderView({ token, footer }: { token: string; footer: ReactNode }) {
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

function ElderRequestCard({ r, token, onChanged }: { r: HelpRequest; token: string; onChanged: () => void }) {
  const [asking, setAsking] = useState(false)
  const { busy, error, run } = useAction()
  const cancel = () => {
    setAsking(false)
    void run(() => cancelHelpRequest(token, r.id), onChanged)
  }
  return (
    <div className={`card help-card${r.status === 'CANCELED' ? ' canceled' : ''}`}>
      <div className="help-card-top">
        <b>{r.kindName}</b>
        <StatusPill r={r} />
      </div>
      <MeetInfo r={r} />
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
