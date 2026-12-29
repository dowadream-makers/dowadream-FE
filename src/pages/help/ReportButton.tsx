import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { reportHelp, type HelpRequest, type ReportReason } from '../../api/help'
import Icon from '../../components/Icon'
import { Modal } from '../../components/Overlay'

const REPORT_REASONS: [ReportReason, string][] = [
  ['NO_SHOW', '약속한 때 오지 않았어요'],
  ['MONEY', '돈이나 물건을 달라고 했어요'],
  ['RUDE', '말이나 행동이 불편했어요'],
  ['OTHER', '다른 문제가 있어요'],
]

/** 신고: 글을 쓰지 않고 이유만 누르면 운영자에게 감 */
export default function ReportButton({ r, token }: { r: HelpRequest; token: string }) {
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
