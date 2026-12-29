import { useState } from 'react'
import type { ConsultBasis } from '../../api/admin'
import { computeFromRows, guessColumns, type ColumnMap } from '../../lib/consultCalc'
import { readTable, saveColumns, savedColumns } from '../../lib/consultFile'
import Result from './Result'

const FIELDS = [
  ['start', '진료 시작 시각', true],
  ['end', '진료 끝 시각', false],
  ['reception', '접수 시각', false],
  ['date', '날짜', false],
] as const

export default function FileConsult({
  current,
  doctors: defaultDoctors,
  busy,
  onApply,
}: {
  current: number
  doctors: number
  busy: boolean
  onApply: (min: number, basis: ConsultBasis, after: () => void) => void
}) {
  const [table, setTable] = useState<{
    name: string
    headers: string[]
    rows: unknown[][]
  } | null>(null)
  const [map, setMap] = useState<ColumnMap>({})
  const [doctors, setDoctors] = useState(String(defaultDoctors))
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setReading(true)
    try {
      const all = await readTable(file)
      const headerIdx = all.findIndex((r) => r.filter((c) => String(c).trim()).length >= 2)
      if (headerIdx < 0) throw new Error('empty')
      const headers = all[headerIdx].map((c) => String(c).trim())
      setTable({ name: file.name, headers, rows: all.slice(headerIdx + 1) })
      setMap(savedColumns(headers) ?? guessColumns(headers))
    } catch {
      setTable(null)
      setError('파일을 읽지 못했어요. .xlsx, .xls, .csv 파일인지, 첫 시트에 표가 있는지 확인해 주세요.')
    } finally {
      setReading(false)
    }
  }

  const result = table && map.start !== undefined ? computeFromRows(table.rows, map, Number(doctors)) : null

  return (
    <div className="hosp-panel">
      <p className="note">
        병원 프로그램에서 내려받은 진료 기록(.xlsx, .xls, .csv)을 올려 주세요.{' '}
        <b>파일은 이 컴퓨터 안에서만 읽고, 서버에는 계산된 숫자만 보내요.</b>
      </p>
      <label className="btn btn-tline hosp-btn hosp-file">
        {reading ? '읽는 중…' : table ? `다른 파일 고르기 (${table.name})` : '파일 고르기'}
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
      </label>
      {error && <div className="form-err">{error}</div>}

      {table && (
        <>
          <b style={{ display: 'block', marginTop: 14 }}>어느 칸인지 골라 주세요</b>
          <div className="hosp-form">
            {FIELDS.map(([key, label, required]) => (
              <label key={key}>
                {label}
                {required ? '' : ' (있으면)'}
                <select
                  className="admin-input"
                  value={map[key] ?? ''}
                  onChange={(e) =>
                    setMap({
                      ...map,
                      [key]: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                >
                  <option value="">{required ? '골라 주세요' : '없음'}</option>
                  {table.headers.map((hd, i) => (
                    <option key={i} value={i}>
                      {hd || `${i + 1}번째 칸`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {map.end === undefined && (
              <label>
                진료한 의사 수
                <input className="admin-input" type="number" min={1} value={doctors} onChange={(e) => setDoctors(e.target.value)} />
              </label>
            )}
          </div>
          <div
            className="admin-table-wrap"
            style={{
              marginTop: 10,
              boxShadow: 'none',
              border: '1px solid var(--line)',
            }}
          >
            <table className="admin-table" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  {table.headers.map((hd, i) => (
                    <th key={i}>{hd}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.slice(0, 3).map((r, ri) => (
                  <tr key={ri}>
                    {table.headers.map((_, i) => (
                      <td key={i}>{String(r[i] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">처음 3줄만 보여요. 엑셀 시각은 숫자로 보일 수 있어요.</p>

          {result &&
            (result.avgConsultMin === null ? (
              <div className="form-err">
                {result.noDate
                  ? '진료 시작 시각만으로 계산하려면 날짜가 필요해요. 날짜 칸을 골라 주시거나 "하루 기록으로 계산"을 써 주세요.'
                  : '고른 칸으로는 계산할 수 있는 줄이 없어요. 칸을 다시 골라 주세요.'}
              </div>
            ) : (
              <Result
                min={result.avgConsultMin}
                current={current}
                busy={busy}
                onApply={() =>
                  onApply(
                    result.avgConsultMin!,
                    {
                      method: 'FILE',
                      count: result.count,
                      from: result.from,
                      to: result.to,
                    },
                    () => saveColumns(table.headers, map),
                  )
                }
              >
                환자 {result.count.toLocaleString()}명
                {result.from && ` · ${result.from}${result.to !== result.from ? ` ~ ${result.to}` : ''}`}
                {result.skipped > 0 && ` · 계산에 못 쓴 ${result.skipped}줄(못 읽은 시각, 0분·3시간 넘는 진료, 환자 한 명뿐인 날)은 뺐어요`}
                {result.actualWaitMin !== null && (
                  <>
                    <br />
                    참고: 접수부터 진료 시작까지 실제 평균 {result.actualWaitMin}분 기다렸어요 (저장 안 함)
                  </>
                )}
              </Result>
            ))}
        </>
      )}
    </div>
  )
}
