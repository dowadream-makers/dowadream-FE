import { useState } from 'react'
import { setHospitalWaiting, setWaitOverride } from '../../api/admin'
import { timeAgo } from '../../lib/format'
import { useAction } from '../../lib/useAction'
import Section, { type CardProps } from './Section'

const SOURCE_NAMES = {
  ADMIN: '직원이 넣은 인원',
  SENSOR: '장치가 센 인원',
  HOSPITAL: '병원 안내',
} as const

const HOLDS = [
  [30, '30분'],
  [60, '1시간'],
  [120, '2시간'],
] as const

const clockText = (iso: string) =>
  new Date(iso).toLocaleTimeString('ko-KR', {
    hour: 'numeric',
    minute: '2-digit',
  })

/** ① 지금 앱에 보이는 값 */
export default function NowCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const w = h.waiting
  const [people, setPeople] = useState('')
  const [minutes, setMinutes] = useState(h.waiting?.minutes && h.waiting.minutes >= 5 ? Math.min(180, h.waiting.minutes) : 20)
  const [hold, setHold] = useState<number>(30)
  const [open, setOpen] = useState<'people' | 'override' | null>(null)
  const act = useAction(onError)

  return (
    <Section num="1" title="지금 앱에 이렇게 보여요">
      {w ? (
        <div className="hosp-now">
          <div className="hosp-big">
            {w.people !== null && <>대기 {w.people}명 · </>}약 {w.minutes}분
          </div>
          <div className="note">
            {SOURCE_NAMES[w.source]} · {timeAgo(w.updatedAt)}
          </div>
        </div>
      ) : (
        <div className="hosp-now">
          <div className="hosp-big muted">대기 정보 없음</div>
          <div className="note">지금은 장치 값도, 직원이 넣은 인원도 없어요. 앱에는 "전화로 물어보세요"로 보여요.</div>
        </div>
      )}

      {data.overrideMinutes !== null && data.overrideUntil && (
        <div className="hosp-banner">
          <span>
            <b>약 {data.overrideMinutes}분</b>으로 안내 중 · {clockText(data.overrideUntil)}까지
          </span>
          <button className="admin-btn" disabled={act.busy} onClick={() => act.run(() => setWaitOverride(token, h.id, null), reload)}>
            지금 풀기
          </button>
        </div>
      )}

      <div className="hosp-actions">
        <button
          className="btn btn-line hosp-btn"
          aria-expanded={open === 'people'}
          onClick={() => setOpen(open === 'people' ? null : 'people')}
        >
          대기 인원 직접 넣기
        </button>
        <button
          className="btn btn-line hosp-btn"
          aria-expanded={open === 'override'}
          onClick={() => setOpen(open === 'override' ? null : 'override')}
        >
          예상 시간 잠깐 정하기
        </button>
      </div>

      {open === 'people' && (
        <div className="hosp-panel">
          <p className="note">지금 대기실에 기다리는 분 수를 넣으면 30분 동안 앱에 보여요. 장치 값보다 먼저 보여요.</p>
          <div className="admin-inline">
            <input
              className="admin-input admin-num"
              type="number"
              min={0}
              max={200}
              value={people}
              onChange={(e) => setPeople(e.target.value)}
              placeholder="명"
            />
            <button
              className="admin-btn"
              disabled={act.busy || people === ''}
              onClick={() =>
                act.run(
                  () => setHospitalWaiting(token, h.id, Number(people)),
                  () => (setPeople(''), reload()),
                )
              }
            >
              저장
            </button>
            {h.adminWaiting !== null && (
              <button
                className="admin-link"
                disabled={act.busy}
                onClick={() => act.run(() => setHospitalWaiting(token, h.id, null), reload)}
              >
                넣은 인원 지우기
              </button>
            )}
          </div>
        </div>
      )}

      {open === 'override' && (
        <div className="hosp-panel">
          <p className="note">
            의사 선생님이 자리를 비우셨을 때처럼 계산이 맞지 않을 때만 써요. 정한 시간이 지나면 저절로 계산값으로 돌아가요.
          </p>
          <div className="hosp-stepper" role="group" aria-label="예상 시간">
            <button className="admin-btn" aria-label="5분 줄이기" disabled={minutes <= 5} onClick={() => setMinutes(minutes - 5)}>
              −
            </button>
            <b>약 {minutes}분</b>
            <button className="admin-btn" aria-label="5분 늘리기" disabled={minutes >= 180} onClick={() => setMinutes(minutes + 5)}>
              +
            </button>
          </div>
          <div className="admin-inline" style={{ marginTop: 10 }}>
            <span className="note">이렇게 안내할 시간</span>
            {HOLDS.map(([m, label]) => (
              <button key={m} className="hosp-chip" aria-pressed={hold === m} onClick={() => setHold(m)}>
                {label}
              </button>
            ))}
          </div>
          <button
            className="btn btn-pink hosp-btn"
            style={{ marginTop: 12 }}
            disabled={act.busy}
            onClick={() =>
              act.run(
                () => setWaitOverride(token, h.id, minutes, hold),
                () => (setOpen(null), reload()),
              )
            }
          >
            약 {minutes}분으로 안내하기
          </button>
        </div>
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}
