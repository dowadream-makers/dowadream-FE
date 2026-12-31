import { useState } from 'react'
import { Navigate } from 'react-router'
import { errorMessage } from '../../api/client'
import Icon from '../../components/Icon'
import { ErrorState, LoadingState } from '../../components/Screen'
import { KEYS, useStored } from '../../lib/storage'
import AdminAccountsTab from './AdminAccountsTab'
import AdminDocsTab from './AdminDocsTab'
import AdminHelpTab from './AdminHelpTab'
import AdminLogin from './AdminLogin'
import HospitalsTab from './HospitalsTab'
import MembersTab from './MembersTab'
import { useAdminSession } from './adminSession'

type Tab = 'hospitals' | 'members' | 'help' | 'docs' | 'accounts'

/**
 * 관리자 페이지: 운영자 로그인 → 병원 대기시간 / 회원 / 생활 도움 / 문서 쉽게 보기 / 운영자 계정.
 * 병원 계정(병원 직원)으로 들어오면 자기 병원 대기시간만 보임.
 */
export default function AdminPage() {
  const [token, setToken] = useStored(KEYS.adminToken)
  if (!token) return <AdminLogin badge="운영자" note="운영자 계정으로만 들어올 수 있어요." onLogin={setToken} />
  return <AdminHome token={token} logout={() => setToken(null)} />
}

function AdminHome({ token, logout }: { token: string; logout: () => void }) {
  const [tab, setTab] = useState<Tab>('hospitals')
  const { me, onError, isSuper } = useAdminSession(token, logout)
  const tabs: [Tab, string][] = [
    ['hospitals', '병원 대기시간'],
    ['members', '회원'],
    ['help', '생활 도움'],
    ['docs', '문서 쉽게 보기'],
    ['accounts', '운영자 계정'],
  ]
  // 병원 계정은 병원 전용 페이지로 (12/18)
  if (me.data && !isSuper) return <Navigate to="/hospital" replace />

  return (
    <div className="admin">
      <header className="admin-head">
        <div className="brand">
          <Icon name="logo" size={30} height={28} />
          도와드림 <span className="pill pill-blush">{me.data?.hospitalName ?? '운영자'}</span>
        </div>
        <nav className="admin-tabs">
          {tabs.map(([key, label]) => (
            <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="admin-link" onClick={logout}>
          {me.data ? `${me.data.loginId} 로그아웃` : '로그아웃'}
        </button>
      </header>
      <main className="admin-main">
        {me.isPending ? (
          <LoadingState />
        ) : me.isError ? (
          <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
        ) : tab === 'hospitals' ? (
          <HospitalsTab token={token} onError={onError} />
        ) : tab === 'members' ? (
          <MembersTab token={token} onError={onError} />
        ) : tab === 'help' ? (
          <AdminHelpTab token={token} onError={onError} />
        ) : tab === 'docs' ? (
          <AdminDocsTab token={token} onError={onError} />
        ) : (
          <AdminAccountsTab token={token} onError={onError} />
        )}
      </main>
    </div>
  )
}
