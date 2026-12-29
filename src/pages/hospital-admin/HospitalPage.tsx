import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fetchAdminHospitals, fetchHospitalPage } from '../../api/admin'
import { errorMessage } from '../../api/client'
import Icon from '../../components/Icon'
import { ErrorState, LoadingState } from '../../components/Screen'
import { KEYS, useStored } from '../../lib/storage'
import AdminLogin from '../admin/AdminLogin'
import { reporting, useAdminSession, type TabProps } from '../admin/adminSession'
import ConsultCard from './ConsultCard'
import DevicesCard from './DevicesCard'
import NowCard from './NowCard'

/**
 * 병원 전용 관리 페이지 (/hospital, 12/18).
 * 병원 계정: 자기 병원만. 전체 관리자: 병원을 골라(?id=) 같은 화면을 봄.
 * 설계: docs/superpowers/specs/2026-12-18-hospital-page-design.md
 */
export default function HospitalPage() {
  const [token, setToken] = useStored(KEYS.adminToken)
  if (!token)
    return (
      <AdminLogin
        badge="병원"
        note={
          <>
            병원 계정으로 로그인해요.
            <br />
            계정은 도와드림 팀에서 만들어 드려요.
          </>
        }
        onLogin={setToken}
      />
    )
  return <HospitalHome token={token} logout={() => setToken(null)} />
}

function HospitalHome({ token, logout }: { token: string; logout: () => void }) {
  const [params, setParams] = useSearchParams()
  const { me, onError, isSuper } = useAdminSession(token, logout)
  const picked = Number(params.get('id')) || null
  const hospitalId = me.data?.hospitalId ?? picked

  return (
    <div className="admin">
      <header className="admin-head">
        <div className="brand">
          <Icon name="logo" size={30} height={28} />
          도와드림 <span className="pill pill-blush">병원</span>
        </div>
        {isSuper && (
          <span className="admin-inline">
            {picked && (
              <button className="admin-link" onClick={() => setParams({})}>
                다른 병원 고르기
              </button>
            )}
            <Link className="admin-link" to="/admin">
              전체 관리로
            </Link>
          </span>
        )}
        <button className="admin-link" onClick={logout}>
          {me.data ? `${me.data.loginId} 로그아웃` : '로그아웃'}
        </button>
      </header>
      <main className="admin-main">
        {me.isPending ? (
          <LoadingState />
        ) : me.isError ? (
          <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
        ) : hospitalId ? (
          <HospitalBody token={token} id={hospitalId} onError={onError} />
        ) : (
          <HospitalPicker token={token} onError={onError} onPick={(id) => setParams({ id: String(id) })} />
        )}
      </main>
    </div>
  )
}

/** 전체 관리자만: 볼 병원 고르기 */
function HospitalPicker({ token, onError, onPick }: TabProps & { onPick: (id: number) => void }) {
  const [q, setQ] = useState('')
  const query = useQuery({
    queryKey: ['admin', 'hospitals', token],
    queryFn: () => reporting(fetchAdminHospitals(token, ''), onError),
  })
  const rows = (query.data ?? []).filter((h) => q.trim() && h.name.includes(q.trim())).slice(0, 20)
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <b style={{ fontSize: 18 }}>어느 병원 페이지를 볼까요?</b>
      <p className="note">전체 관리자는 병원을 골라 그 병원 직원이 보는 화면을 똑같이 볼 수 있어요.</p>
      <input
        className="admin-input"
        style={{ width: '100%', marginTop: 10 }}
        placeholder="병원 이름으로 찾기"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div style={{ marginTop: 8 }}>
        {rows.map((h) => (
          <button key={h.id} className="hosp-pick" onClick={() => onPick(h.id)}>
            <b>{h.name}</b> <span className="note">{h.address ?? ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function HospitalBody({ token, id, onError }: TabProps & { id: number }) {
  const query = useQuery({
    queryKey: ['admin', 'hospital-page', token, id],
    queryFn: () => reporting(fetchHospitalPage(token, id), onError),
    refetchInterval: 30_000, // 장치 값은 3분, 직원 입력은 30분 뒤 사라지므로 자주 새로
  })
  if (query.isPending) return <LoadingState />
  // 새로 고침이 잠깐 실패해도 있던 화면(방금 만든 장치 키 포함)은 그대로 둔다
  if (!query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
  const data = query.data
  const props = { token, data, onError, reload: () => query.refetch() }
  return (
    <>
      <h1 className="hosp-title">
        {data.hospital.name}
        <span className="note"> {data.hospital.typeName ?? ''}</span>
      </h1>
      <div className="hosp-grid">
        <div className="hosp-col">
          <NowCard {...props} />
          <DevicesCard {...props} />
        </div>
        <ConsultCard {...props} />
      </div>
    </>
  )
}
