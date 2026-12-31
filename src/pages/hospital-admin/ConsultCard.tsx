import { useState } from 'react'
import { setConsultMinutes, type ConsultBasis } from '../../api/admin'
import { fromDaily } from '../../lib/consultCalc'
import { useAction } from '../../lib/useAction'
import FileConsult from './FileConsult'
import Result from './Result'
import Section, { type CardProps } from './Section'

const dateText = (iso: string) => `${new Date(iso).getMonth() + 1}월 ${new Date(iso).getDate()}일`

const METHOD_TEXT = {
  MANUAL: '숫자로 적음',
  DAILY: '하루 기록으로 계산',
  FILE: '병원 기록 파일로 계산',
} as const

/** ③ 한 분 진료 시간 */
export default function ConsultCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const [tab, setTab] = useState<'manual' | 'daily' | 'file' | null>(null)
  const act = useAction(onError)
  const b = data.consultBasis
  const apply = (min: number, basis: ConsultBasis, after?: () => void) => {
    if (!(min >= 1 && min <= 60)) {
      act.setError('한 분 진료 시간은 1~60분이어야 해요. 넣은 값을 다시 확인해 주세요.')
      return
    }
    act.run(
      () => setConsultMinutes(token, h.id, Math.round(min * 10) / 10, basis),
      () => (setTab(null), after?.(), reload()),
    )
  }

  return (
    <Section num="3" title="한 분 진료 시간">
      <div className="hosp-big">{h.avgConsultMin}분</div>
      <div className="note">
        {b
          ? `${b.updatedAt ? dateText(b.updatedAt) + ' ' : ''}${METHOD_TEXT[b.method]}${b.count ? ` · 환자 ${b.count.toLocaleString()}명` : ''}`
          : '아직 기본값이에요.'}
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        예상 시간 = 대기 인원 × 한 분 진료 시간 ÷ 의사 수({h.doctorTotal ?? 1}
        명). 병원 기록으로 맞추면 앱의 예상 시간이 정확해져요.
      </p>
      <div className="hosp-tabs" role="tablist">
        {(
          [
            ['manual', '숫자로 적기'],
            ['daily', '하루 기록으로 계산'],
            ['file', '엑셀·CSV 올리기'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="hosp-chip" onClick={() => setTab(tab === k ? null : k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'manual' && <ManualConsult current={h.avgConsultMin} busy={act.busy} onApply={(m) => apply(m, { method: 'MANUAL' })} />}
      {tab === 'daily' && (
        <DailyConsult
          current={h.avgConsultMin}
          doctors={h.doctorTotal ?? 1}
          busy={act.busy}
          onApply={(m, n) => apply(m, { method: 'DAILY', count: n })}
        />
      )}
      {tab === 'file' && (
        <FileConsult
          current={h.avgConsultMin}
          doctors={h.doctorTotal ?? 1}
          busy={act.busy}
          onApply={(m, basis, after) => apply(m, basis, after)}
        />
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}

function ManualConsult({ current, busy, onApply }: { current: number; busy: boolean; onApply: (min: number) => void }) {
  const [v, setV] = useState(String(current))
  return (
    <div className="hosp-panel admin-inline">
      <input className="admin-input admin-num" type="number" min={1} max={60} step={0.5} value={v} onChange={(e) => setV(e.target.value)} />
      <span>분</span>
      <button className="admin-btn" disabled={busy || v === '' || Number(v) === current} onClick={() => onApply(Number(v))}>
        저장
      </button>
    </div>
  )
}

function DailyConsult({
  current,
  doctors: defaultDoctors,
  busy,
  onApply,
}: {
  current: number
  doctors: number
  busy: boolean
  onApply: (min: number, patients: number) => void
}) {
  const [patients, setPatients] = useState('')
  const [hours, setHours] = useState('')
  const [doctors, setDoctors] = useState(String(defaultDoctors))
  const min = fromDaily(Number(patients), Number(hours) * 60, Number(doctors))
  return (
    <div className="hosp-panel">
      <p className="note">하루(또는 며칠 합계) 기록을 적어 주세요. 진료한 시간은 점심시간을 뺀 시간이에요.</p>
      <div className="hosp-form">
        <label>
          진료한 환자 수
          <input
            className="admin-input"
            type="number"
            min={1}
            value={patients}
            onChange={(e) => setPatients(e.target.value)}
            placeholder="80"
          />
        </label>
        <label>
          진료한 시간(시간)
          <input
            className="admin-input"
            type="number"
            min={0.5}
            step={0.5}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="8"
          />
        </label>
        <label>
          진료한 의사 수
          <input className="admin-input" type="number" min={1} value={doctors} onChange={(e) => setDoctors(e.target.value)} />
        </label>
      </div>
      {min !== null && (
        <Result min={min} current={current} busy={busy} onApply={() => onApply(min, Number(patients))}>
          환자 {Number(patients).toLocaleString()}명 · {hours}시간 · 의사 {doctors}명
        </Result>
      )}
    </div>
  )
}
