import { useQuery } from '@tanstack/react-query'
import { fetchDocumentStats } from '../../api/admin'
import { errorMessage } from '../../api/client'
import { ErrorState, LoadingState } from '../../components/Screen'
import Stat from './Stat'
import { reporting, type TabProps } from './adminSession'

/** 문서 쉽게 보기 사용 현황 (12/7 회의: 문서 요약 페이지도 운영자 페이지). 문서 내용은 저장하지 않아 횟수·시간만 */
export default function AdminDocsTab({ token, onError }: TabProps) {
  const stats = useQuery({
    queryKey: ['admin', 'docs', token],
    queryFn: () => reporting(fetchDocumentStats(token), onError),
    refetchInterval: 60_000,
  })
  if (stats.isPending) return <LoadingState />
  if (stats.isError) return <ErrorState message={errorMessage(stats.error)} onRetry={() => void stats.refetch()} />
  const d = stats.data
  const today = d.days[0]
  const sum = (k: 'text' | 'image' | 'failed') => d.days.reduce((s, x) => s + x[k], 0)
  const max = Math.max(1, ...d.days.map((x) => x.text + x.image))

  return (
    <>
      <div className="admin-stats">
        <Stat label="맥미니 AI" value={d.aiAvailable ? '켜짐' : '꺼짐'} />
        <Stat label="오늘 풀이" value={`${today.text + today.image}번`} />
        <Stat label="14일 풀이" value={`${sum('text') + sum('image')}번`} />
        <Stat label="14일 사진 풀이" value={`${sum('image')}번`} />
        <Stat label="14일 실패" value={`${sum('failed')}번`} />
        <Stat label="14일 쓴 회원" value={`${d.members14d}명`} />
      </div>
      <p className="note" style={{ margin: '0 0 12px' }}>
        문서 사진과 글자는 요약에만 쓰고 저장하지 않아서, 여기서는 횟수·걸린 시간·실패만 볼 수 있어요. 회원 한 명은 1시간에 {d.limitPerHour}
        번까지 쓸 수 있어요.
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>날짜</th>
              <th>글자 풀이</th>
              <th>사진 풀이</th>
              <th>실패</th>
              <th>평균 걸린 시간</th>
              <th style={{ width: '30%' }} />
            </tr>
          </thead>
          <tbody>
            {d.days.map((x) => (
              <tr key={x.date}>
                <td>{x.date}</td>
                <td>{x.text}</td>
                <td>{x.image}</td>
                <td className={x.failed ? 'admin-danger' : undefined}>{x.failed}</td>
                <td>{x.avgSeconds !== null ? `${x.avgSeconds}초` : '-'}</td>
                <td>
                  <div className="admin-bar">
                    <i style={{ width: `${((x.text + x.image) / max) * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
