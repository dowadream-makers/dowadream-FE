import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { errorMessage } from '../api/client'
import { useHospitals } from '../api/hospitals'
import type { Hospital } from '../api/types'
import HospitalCard from '../components/HospitalCard'
import { CallSheet, RouteSheet } from '../components/HospitalSheets'
import Icon from '../components/Icon'
import { AppBar, ErrorState, FontButton, LoadingState, Screen } from '../components/Screen'
import TabBar from '../components/TabBar'
import { useLocation } from '../lib/location'
import { useFavorites } from '../lib/storage'

/** "무릎이 아파요" → "무릎 통증", 그 밖엔 "기침·가래 증상" */
function symptomSubject(name: string) {
  const pain = name.match(/^(.+)[이가] 아파요$/)
  return pain ? `${pain[1]} 통증` : `${name} 증상`
}

/** 한 번에 그리는 병원 카드 수. '더 보기'로 늘림 */
const PAGE = 20

/** 06 병원 목록 · 07 관심 병원 (주소: /hospitals?dept=05&symptom=..., ?tab=fav, ?search=1) */
export default function HospitalListPage() {
  const [params, setParams] = useSearchParams()
  const favTab = params.get('tab') === 'fav'
  const searchMode = params.get('search') === '1'
  const dept = params.get('dept') ?? undefined
  const symptom = params.get('symptom')
  const bySpecialist = params.get('sort') === 'spec'
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const coords = useLocation()
  const fav = useFavorites()
  const [call, setCall] = useState<Hospital | null>(null)
  const [route, setRoute] = useState<Hospital | null>(null)

  const waitingName = !favTab && searchMode && !dept && !q.trim() // 이름을 넣기 전엔 전체 병원을 부르지 않음
  const filter = favTab ? { ids: fav.ids } : { dept, q: q.trim() || undefined }
  const enabled = favTab ? fav.ids.length > 0 : !waitingName
  const { data, isPending, error, refetch } = useHospitals(filter, coords, enabled)

  // 서버는 가까운 순으로 준다. 전문의 많은 순은 여기서 다시 정렬(같으면 가까운 순 유지, 정보 없음은 뒤로).
  // 진료과로 찾았으면 그 과 전문의 수로
  const specialists = (h: Hospital) => (dept && h.deptSpecialistCount !== undefined ? h.deptSpecialistCount : h.specialistTotal) ?? -1
  const sorted = (list: Hospital[]) =>
    bySpecialist ? [...list].sort((a, b) => specialists(b) - specialists(a)) : list

  // 관심 병원은 가까운 순·전문의 순과 상관없이 맨 위에. 이름으로 찾을 때는 찾은 순서 그대로
  const favFirst = !favTab && !searchMode && data ? sorted(data.filter((h) => fav.has(h.id))) : []
  const others = data ? sorted(favFirst.length > 0 ? data.filter((h) => !fav.has(h.id)) : data) : []

  const card = (h: Hospital) => (
    <HospitalCard
      key={h.id}
      h={h}
      byDept={!favTab && !!dept}
      detailHref={detailHref(h.id)}
      onCall={() => setCall(h)}
      onRoute={() => setRoute(h)}
    />
  )

  const setSort = (spec: boolean) => {
    const next = new URLSearchParams(params)
    if (spec) next.set('sort', 'spec')
    else next.delete('sort')
    setShown(PAGE)
    setParams(next, { replace: true })
  }

  const setTab = (fav: boolean) => {
    const next = new URLSearchParams(params)
    if (fav) next.set('tab', 'fav')
    else next.delete('tab')
    setParams(next, { replace: true })
  }

  const detailHref = (id: number) => {
    const qs = new URLSearchParams()
    if (dept && !favTab) qs.set('dept', dept)
    if (symptom) qs.set('symptom', symptom)
    return `/hospitals/${id}${qs.size ? `?${qs}` : ''}`
  }
  const deptName = data?.find((h) => h.deptName)?.deptName
  const showTip = !favTab && symptom && dept && deptName

  return (
    <Screen>
      <AppBar title="병원 찾기" back right={<FontButton />} />
      <div className="content">
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={!favTab} className={favTab ? '' : 'on'} onClick={() => setTab(false)}>
            주변 병원
          </button>
          <button role="tab" aria-selected={favTab} className={favTab ? 'on' : ''} onClick={() => setTab(true)}>
            <Icon name="star" size={18} style={{ color: 'var(--pink)' }} />
            관심 병원
          </button>
        </div>

        {!favTab && searchMode && (
          <div className="field" style={{ marginTop: 12 }}>
            <Icon name="search" size={22} style={{ color: 'var(--teal)' }} />
            <input
              autoFocus
              enterKeyHint="search"
              aria-label="병원 이름"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setShown(PAGE)
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              placeholder="병원 이름 찾기 (예: 내과)"
            />
            {q && (
              <button className="field-btn" onClick={() => setQ('')}>
                지우기
              </button>
            )}
          </div>
        )}
        {showTip ? (
          <div className="tip" style={{ margin: '12px 0 14px' }}>
            <Icon name="dept" />
            <span>
              {symptomSubject(symptom)}은 <b>{deptName}</b>를 보세요.
            </span>
          </div>
        ) : (
          <div style={{ height: 14 }} />
        )}
        {!favTab && coords.status === 'default' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '-4px 0 12px' }}>
            <p className="note" style={{ flex: 1 }}>
              노원구청 기준 거리예요.
            </p>
            <button className="field-btn" onClick={coords.retry}>
              내 위치 다시 찾기
            </button>
          </div>
        )}

        {!favTab && !waitingName && (
          <div className="chips sm" role="radiogroup" aria-label="정렬" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button className={`chip${bySpecialist ? '' : ' on'}`} role="radio" aria-checked={!bySpecialist} onClick={() => setSort(false)}>
              가까운 순
            </button>
            <button className={`chip${bySpecialist ? ' on' : ''}`} role="radio" aria-checked={bySpecialist} onClick={() => setSort(true)}>
              전문의 많은 순
            </button>
          </div>
        )}

        {!favTab && !waitingName && bySpecialist && (
          <p className="note" style={{ margin: '-2px 0 12px' }}>
            {dept ? '이 진료과' : '병원 전체'} 전문의 수예요. 많다고 더 좋은 병원이라는 뜻은 아니에요. 보는 병은 전화로 물어보세요.
          </p>
        )}

        {waitingName ? (
          <div className="state">
            <p>찾는 병원 이름을 넣어 주세요.</p>
            <p style={{ marginTop: 6 }}>이름을 조금만 넣어도 돼요. (예: 내과)</p>
          </div>
        ) : favTab && fav.ids.length === 0 ? (
          <div className="state">
            <p>아직 관심 병원이 없어요.</p>
            <p style={{ marginTop: 6 }}>병원 카드의 별을 누르면 여기에 모여요.</p>
            <button className="btn btn-line btn-sm" onClick={() => setTab(false)}>
              주변 병원 보기
            </button>
          </div>
        ) : isPending ? (
          <LoadingState message="병원을 불러오는 중이에요…" />
        ) : error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
        ) : data.length === 0 ? (
          <div className="state">
            {q.trim() ? (
              <>
                <p>'{q.trim()}' 이름의 병원이 없어요.</p>
                <p style={{ marginTop: 6 }}>이름을 조금만 넣어 보세요. (예: 내과)</p>
              </>
            ) : (
              <p>조건에 맞는 병원이 없어요.</p>
            )}
            <Link to="/symptom" className="btn btn-line btn-sm">
              증상으로 찾기
            </Link>
          </div>
        ) : (
          <>
            {favFirst.length > 0 && (
              <>
                <h2 className="sec-h" style={{ marginTop: 0 }}>관심 병원</h2>
                {favFirst.map(card)}
                {others.length > 0 && <h2 className="sec-h">다른 병원</h2>}
              </>
            )}
            {others.slice(0, shown).map(card)}
            {others.length > shown && (
              <button className="btn btn-line" onClick={() => setShown(shown + PAGE)}>
                병원 더 보기 ({others.length - shown}곳 남음)
              </button>
            )}
          </>
        )}
      </div>
      <TabBar />
      {call && <CallSheet hospital={call} symptom={symptom} onClose={() => setCall(null)} />}
      {route && <RouteSheet hospital={route} from={coords.status === 'ok' ? coords : undefined} onClose={() => setRoute(null)} />}
    </Screen>
  )
}
