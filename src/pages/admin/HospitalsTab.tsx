import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { fetchAdminHospitals, setConsultMinutes, setHospitalWaiting, type AdminHospital } from '../../api/admin'
import { errorMessage } from '../../api/client'
import { ErrorState, LoadingState } from '../../components/Screen'
import { timeAgo } from '../../lib/format'
import { useAction } from '../../lib/useAction'
import Stat from './Stat'
import { reporting, type TabProps } from './adminSession'

const SOURCE_NAMES = { ADMIN: '직원 입력', SENSOR: '장치', HOSPITAL: '병원 안내' } as const

/** 병원 대기시간 */
export default function HospitalsTab({ token, onError }: TabProps) {
  const [q, setQ] = useState('')
  const [onlyShown, setOnlyShown] = useState(false)
  const query = useQuery({
    queryKey: ['admin', 'hospitals', token],
    queryFn: () => reporting(fetchAdminHospitals(token, ''), onError),
    refetchInterval: 60_000, // 직원 입력은 30분, 장치 값은 3분 뒤 사라지므로 1분마다 새로
  })
  const all = query.data ?? []
  const rows = all.filter((h) => h.name.includes(q.trim()) && (!onlyShown || h.waiting))

  return (
    <>
      <div className="admin-stats">
        <Stat label="노원구 병원" value={`${all.length}곳`} />
        <Stat label="지금 앱에 대기 정보가 보이는 곳" value={`${all.filter((h) => h.waiting).length}곳`} />
        <Stat label="직원 입력" value={`${all.filter((h) => h.waiting?.source === 'ADMIN').length}곳`} />
        <Stat label="장치" value={`${all.filter((h) => h.waiting?.source === 'SENSOR').length}곳`} />
      </div>
      <p className="note" style={{ margin: '0 0 12px' }}>
        직원이 넣은 대기 인원은 30분 동안 앱에 보이고, 그 뒤엔 장치 값이나 "정보 없음"으로 돌아가요. 예상 시간 = 대기 인원 × 평균 진료시간 ÷
        의사 수 (5분 단위 올림).
      </p>
      <div className="admin-tools">
        <input className="admin-input" placeholder="병원 이름으로 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="admin-check">
          <input type="checkbox" checked={onlyShown} onChange={(e) => setOnlyShown(e.target.checked)} />
          대기 정보가 보이는 곳만
        </label>
      </div>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>병원</th>
                <th>의사</th>
                <th>지금 앱에 보이는 값</th>
                <th>대기 인원 입력</th>
                <th>평균 진료(분)</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 200).map((h) => (
                <HospitalRow key={h.id} h={h} token={token} onError={onError} onSaved={() => query.refetch()} />
              ))}
            </tbody>
          </table>
          {rows.length > 200 && (
            <p className="note" style={{ padding: 12 }}>
              {rows.length}곳 중 200곳만 보여요. 이름으로 찾아 주세요.
            </p>
          )}
          {rows.length === 0 && <div className="state">맞는 병원이 없어요.</div>}
        </div>
      )}
    </>
  )
}

function HospitalRow({ h, token, onError, onSaved }: TabProps & { h: AdminHospital; onSaved: () => void }) {
  const [people, setPeople] = useState('')
  const [minutes, setMinutes] = useState(String(h.avgConsultMin))
  const act = useAction(onError)
  const run = (action: () => Promise<unknown>) => act.run(action, () => (setPeople(''), onSaved()))
  const { busy, error } = act

  const w = h.waiting
  return (
    <tr>
      <td>
        <b>{h.name}</b>
        <div className="note">
          {h.typeName ?? ''} {h.address ?? ''}
        </div>
        <Link className="admin-link" to={`/hospital?id=${h.id}`}>
          병원 페이지 열기
        </Link>
      </td>
      <td>{h.doctorTotal ?? '-'}</td>
      <td>
        {w ? (
          <>
            <b>
              {w.people !== null && `${w.people}명 · `}약 {w.minutes}분
            </b>
            <div className="note">
              {SOURCE_NAMES[w.source]} · {timeAgo(w.updatedAt)}
            </div>
          </>
        ) : (
          <span className="muted">정보 없음</span>
        )}
        {h.sensorWaiting !== null && w?.source !== 'SENSOR' && h.sensorUpdatedAt && (
          <div className="note">
            장치 마지막 값 {h.sensorWaiting}명 ({timeAgo(h.sensorUpdatedAt)})
          </div>
        )}
      </td>
      <td>
        <div className="admin-inline">
          <input
            className="admin-input admin-num"
            type="number"
            min={0}
            max={200}
            placeholder="명"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
          <button
            className="admin-btn"
            disabled={busy || people === ''}
            onClick={() => run(() => setHospitalWaiting(token, h.id, Number(people)))}
          >
            저장
          </button>
          {h.adminWaiting !== null && (
            <button className="admin-link" disabled={busy} onClick={() => run(() => setHospitalWaiting(token, h.id, null))}>
              지우기
            </button>
          )}
        </div>
        {error && <div className="form-err">{error}</div>}
      </td>
      <td>
        <div className="admin-inline">
          <input
            className="admin-input admin-num"
            type="number"
            min={1}
            max={60}
            step={0.5}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
          {Number(minutes) !== h.avgConsultMin && (
            <button
              className="admin-btn"
              disabled={busy || minutes === ''}
              onClick={() => run(() => setConsultMinutes(token, h.id, Number(minutes)))}
            >
              저장
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}
