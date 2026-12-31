import { useEffect, useState } from 'react'

/** 기다리는 동안: 돌아가는 표시 + 지난 시간(멈춘 게 아니라는 것을 보여 줌) + 진행 막대(알 때만) */
export default function Waiting({ message, ratio, hint }: { message: string; ratio?: number; hint: string }) {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '8px 0' }}>
      <div className="doc-spin" aria-hidden />
      <p style={{ fontSize: 20, fontWeight: 900, marginTop: 12 }}>{message}</p>
      <p style={{ fontSize: 17, fontWeight: 700, color: 'var(--teal-ink)', marginTop: 4 }}>
        {ratio !== undefined ? `${Math.round(ratio * 100)}% · ` : ''}
        {sec}초 지났어요
      </p>
      <div className="doc-bar" role="progressbar" aria-valuenow={ratio !== undefined ? Math.round(ratio * 100) : undefined} aria-valuemin={0} aria-valuemax={100}>
        <i className={ratio === undefined ? 'doc-bar-run' : undefined} style={ratio !== undefined ? { width: `${Math.round(ratio * 100)}%` } : undefined} />
      </div>
      <p className="note" style={{ marginTop: 10 }}>{hint}</p>
    </div>
  )
}
