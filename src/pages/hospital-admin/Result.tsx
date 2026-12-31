import type { ReactNode } from 'react'

export default function Result({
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
