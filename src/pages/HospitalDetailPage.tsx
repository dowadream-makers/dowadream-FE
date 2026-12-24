import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { useHospital } from '../api/hospitals'
import FavButton from '../components/FavButton'
import { HospitalSub } from '../components/HospitalCard'
import { CallSheet, RouteSheet } from '../components/HospitalSheets'
import Icon from '../components/Icon'
import { AppBar, ErrorState, FontButton, LoadingState, Screen } from '../components/Screen'
import { LevelBadge, People } from '../components/Waiting'
import { timeAgo } from '../lib/format'
import { useLocation } from '../lib/location'

/** 08 병원 정보 (+ 09 전화 연결, 10 길찾기 시트) */
export default function HospitalDetailPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const symptom = params.get('symptom')
  const dept = params.get('dept') ?? undefined // 목록에서 찾던 진료과
  const coords = useLocation()
  const { data: h, isPending, error, refetch } = useHospital(id!, coords, undefined, true, dept)
  const [sheet, setSheet] = useState<'call' | 'route' | null>(null)

  if (isPending || error) {
    return (
      <Screen>
        <AppBar title="병원 정보" back right={<FontButton />} />
        {isPending ? (
          <LoadingState message="병원 정보를 불러오는 중이에요…" />
        ) : error instanceof ApiError && error.status === 404 ? (
          <div className="state">
            <p>이 병원 정보를 찾지 못했어요.</p>
            <p style={{ marginTop: 6 }}>병원 찾기에서 다시 골라 주세요.</p>
            <Link to="/hospitals" replace className="btn btn-line btn-sm">
              병원 찾기로 가기
            </Link>
          </div>
        ) : (
          <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
        )}
      </Screen>
    )
  }

  const w = h.waiting
  return (
    <Screen>
      <AppBar
        title="병원 정보"
        back
        right={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FontButton />
            <FavButton id={h.id} style={{ margin: 0 }} />
          </div>
        }
      />
      <div className="content">
        <h2 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.5 }}>
          {h.name}
          {h.demo && <span className="pill pill-blush" style={{ marginLeft: 8, verticalAlign: 'middle' }}>시연</span>}
        </h2>
        <HospitalSub h={h} byDept={!!dept} style={{ fontSize: 18, margin: '4px 0 16px' }} />
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 19, fontWeight: 900 }}>진료실 앞 상황</div>
            <LevelBadge waiting={w} />
          </div>
          {w ? (
            <>
              {w.people !== null && (
                <div className={`wait${w.level === 'FULL' ? ' full' : ''}`} style={{ background: 'transparent', padding: 0, marginTop: 14 }}>
                  <People waiting={w} size={34} />
                  <div className="wait-r">
                    <div className="n" style={{ fontSize: 28 }}>
                      {w.people}명<small>대기 중</small>
                    </div>
                  </div>
                </div>
              )}
              <div style={{ fontSize: 21, fontWeight: 800, marginTop: 10 }}>약 {w.minutes}분 기다려요</div>
              <div className="note" style={{ marginTop: 4 }}>
                {w.source === 'HOSPITAL' ? `병원에서 알려 준 시간이에요 · ${timeAgo(w.updatedAt)}` : `${timeAgo(w.updatedAt)} 확인`}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 19, fontWeight: 800, marginTop: 14, lineHeight: 1.45 }}>
                보통 병원에서는 <b>17분쯤</b> 기다려요.
              </div>
              <div className="muted" style={{ fontSize: 17, fontWeight: 700, marginTop: 6, lineHeight: 1.45 }}>
                이 병원의 지금 대기 인원은 몰라요. 정확한 건 병원에 전화로 물어보세요.
              </div>
              <div className="note" style={{ marginTop: 6 }}>
                전국 평균 (2024 의료서비스 경험조사)
              </div>
            </>
          )}
        </div>
        <div className="card" style={{ marginTop: 14, padding: '6px 18px' }}>
          <dl>
            <div className="info-row">
              <dt>전화번호</dt>
              <dd style={{ color: h.phone ? 'var(--teal-ink)' : 'var(--ink-2)' }}>
                {h.phone ? (
                  <button style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textDecoration: 'underline' }} onClick={() => setSheet('call')}>
                    {h.phone}
                  </button>
                ) : (
                  '정보 없음'
                )}
              </dd>
            </div>
            <div className="info-row">
              <dt>주소</dt>
              <dd>{h.address ?? '정보 없음'}</dd>
            </div>
          </dl>
        </div>
        <p className="note" style={{ marginTop: 12 }}>
          {h.demo
            ? h.waiting?.source === 'SENSOR'
              ? '시연용 병원이에요. 대기 인원은 대기실 출입 감지 장치가 센 값이에요.'
              : '시연용 가상 병원이에요.'
            : '자료: 건강보험심사평가원, 국립중앙의료원'}
        </p>
      </div>
      <div className="bottom-bar" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {(!h.phone || h.lat == null || h.lng == null) && (
          <p className="note" style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
            {!h.phone && h.lat == null ? '전화번호와 위치 정보가 없어요.' : !h.phone ? '전화번호 정보가 없어요.' : '위치 정보가 없어 길찾기를 할 수 없어요.'}
          </p>
        )}
        <button className="btn btn-teal" disabled={!h.phone} onClick={() => setSheet('call')}>
          <Icon name="phone" size={22} />
          전화하기
        </button>
        <button className="btn btn-pink" disabled={h.lat == null || h.lng == null} onClick={() => setSheet('route')}>
          <Icon name="pin" size={22} />
          길찾기
        </button>
      </div>
      {sheet === 'call' && <CallSheet hospital={h} symptom={symptom} onClose={() => setSheet(null)} />}
      {sheet === 'route' && <RouteSheet hospital={h} from={coords.status === 'ok' ? coords : undefined} onClose={() => setSheet(null)} />}
    </Screen>
  )
}
