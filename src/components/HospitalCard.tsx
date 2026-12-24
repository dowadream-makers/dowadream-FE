import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import type { Hospital } from '../api/types'
import { formatDistance } from '../lib/format'
import FavButton from './FavButton'
import Icon from './Icon'
import { WaitBox } from './Waiting'

/** 진료과로 찾았으면 그 과 전문의 수, 아니면(또는 그 과 정보가 없으면) 병원 전체라고 밝혀서 */
function specialistText(h: Hospital, byDept: boolean): string | null {
  if (byDept && h.deptName && h.deptSpecialistCount) return `${h.deptName} 전문의 ${h.deptSpecialistCount}명`
  return h.specialistTotal ? `병원 전체 전문의 ${h.specialistTotal}명` : null
}

/** "정형외과 · 450m · 정형외과 전문의 2명" */
export function HospitalSub({ h, byDept, style }: { h: Hospital; byDept: boolean; style?: CSSProperties }) {
  const parts = [h.deptName, h.distanceM != null ? formatDistance(h.distanceM) : null].filter(Boolean)
  const specialist = specialistText(h, byDept)
  return (
    <div className="h-sub" style={style}>
      {parts.join(' · ')}
      {specialist && (
        <>
          {parts.length > 0 && ' · '}
          <b>{specialist}</b>
        </>
      )}
    </div>
  )
}

/** 병원 카드 (시안 06·07) */
export default function HospitalCard({
  h,
  byDept,
  detailHref,
  onCall,
  onRoute,
}: {
  h: Hospital
  byDept: boolean
  detailHref: string
  onCall: () => void
  onRoute: () => void
}) {
  return (
    <article className="h-card">
      <div className="h-top">
        <Link to={detailHref}>
          <div className="h-name">
            {h.name}
            {h.demo && <span className="pill pill-blush" style={{ marginLeft: 6, height: 24, fontSize: 13 }}>시연</span>}
            <Icon name="next" size={20} style={{ color: 'var(--ink-2)' }} />
          </div>
          <HospitalSub h={h} byDept={byDept} />
        </Link>
        <FavButton id={h.id} />
      </div>
      <WaitBox waiting={h.waiting} />
      <div className="h-act">
        {h.phone && (
          <button className="btn btn-teal" onClick={onCall}>
            <Icon name="phone" size={22} />
            전화
          </button>
        )}
        {h.lat != null && h.lng != null && (
          <button className="btn btn-pink" onClick={onRoute}>
            <Icon name="pin" size={22} />
            길찾기
          </button>
        )}
      </div>
    </article>
  )
}
