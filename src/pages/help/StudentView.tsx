import { useState } from 'react'
import type { HelperStatus, SchoolLevel } from '../../api/help'
import Activities from './Activities'
import OpenList from './OpenList'

export default function StudentView({
  token,
  schoolLevel,
  helperStatus,
  onRecheck,
}: {
  token: string
  schoolLevel: SchoolLevel
  helperStatus: HelperStatus
  onRecheck: () => void
}) {
  const [tab, setTab] = useState<'open' | 'mine'>('open')
  return (
    <>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button aria-pressed={tab === 'open'} className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>
          도움 기다리는 분
        </button>
        <button aria-pressed={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>
          내 활동
        </button>
      </div>
      {tab === 'open' && helperStatus !== 'APPROVED' ? (
        <div className="card state">
          {helperStatus === 'BLOCKED' ? (
            <p>지금은 봉사 활동을 할 수 없어요.</p>
          ) : (
            <>
              <p>
                <b>운영자가 확인하고 있어요</b>
              </p>
              <p style={{ marginTop: 6 }}>어르신이 안심하실 수 있게 학생을 확인한 뒤 연결해요. 확인이 끝나면 여기에 요청이 보여요.</p>
              <button className="btn btn-line btn-sm" onClick={onRecheck}>
                확인됐는지 보기
              </button>
            </>
          )}
        </div>
      ) : tab === 'open' ? (
        <OpenList token={token} onAccepted={() => setTab('mine')} />
      ) : (
        <Activities token={token} schoolLevel={schoolLevel} onFind={() => setTab('open')} />
      )}
    </>
  )
}
