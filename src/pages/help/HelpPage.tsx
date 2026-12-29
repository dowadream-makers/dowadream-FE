import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../../api/client'
import { fetchHelpProfile } from '../../api/help'
import { AppBar, ErrorState, FontButton, LoadingState, Screen } from '../../components/Screen'
import { useLogin } from '../../lib/storage'
import ElderView from './ElderView'
import Intro from './Intro'
import RoleChoose from './RoleChoose'
import StudentView from './StudentView'

/**
 * 17 생활 도움 요청 → 학생 봉사 연결 (12/7 회의).
 * 어르신은 시간·장소를 정해 요청하고, 가까운 학생이 수락한다. 학생은 확인된 활동으로 확인서를 받는다.
 * 로그인 전에도 화면은 보이고(시연), 시작하려면 로그인.
 */
export default function HelpPage() {
  const { info, logout } = useLogin()
  const [changing, setChanging] = useState(false)
  const token = info?.token ?? ''
  const profile = useQuery({
    queryKey: ['help', 'profile', token],
    queryFn: () => fetchHelpProfile(token),
    enabled: !!info,
    retry: false,
  })

  const expired = profile.error instanceof ApiError && profile.error.status === 401
  useEffect(() => {
    if (expired && info) logout() // 로그인이 만료됐으면 로그인 전 화면으로
  }, [expired, info, logout])

  if (!info)
    return (
      <Shell>
        <Guest />
      </Shell>
    )
  if (profile.isPending)
    return (
      <Shell>
        <LoadingState />
      </Shell>
    )
  if (profile.isError)
    return (
      <Shell>
        <ErrorState message={errorMessage(profile.error)} onRetry={() => void profile.refetch()} />
      </Shell>
    )

  const role = profile.data.role
  if (!role || changing) {
    return (
      <Shell>
        <RoleChoose
          token={token}
          current={profile.data}
          initial={role === 'ELDER' ? 'STUDENT' : role === 'STUDENT' ? 'ELDER' : null}
          onDone={() => {
            setChanging(false)
            profile.refetch()
          }}
        />
      </Shell>
    )
  }
  return (
    <Shell>
      {role === 'ELDER' ? (
        <ElderView token={token} footer={<ChangeRole label="학생 봉사자로 바꾸기" onClick={() => setChanging(true)} />} />
      ) : (
        <>
          <StudentView
            token={token}
            schoolLevel={profile.data.schoolLevel ?? 'UNIV'}
            helperStatus={profile.data.helperStatus ?? 'PENDING'}
            onRecheck={() => void profile.refetch()}
          />
          <ChangeRole label="도움 받는 쪽으로 바꾸기" onClick={() => setChanging(true)} />
        </>
      )}
    </Shell>
  )
}

function ChangeRole({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="btn btn-ghost" style={{ marginTop: 8 }} onClick={onClick}>
      {label}
    </button>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <AppBar title="생활 도움" back right={<FontButton />} />
      <div className="content">{children}</div>
    </Screen>
  )
}

/** 로그인 전: 어떻게 돌아가는지 보여 주고 로그인으로 */
function Guest() {
  const navigate = useNavigate()
  return (
    <>
      <Intro />
      <div className="help-two">
        <div className="card">
          <b>도움이 필요하신 분</b>
          <p className="note">병원 동행, 서류 발급, 휴대폰 사용. 날짜·시간과 만날 곳을 정해 요청하세요.</p>
        </div>
        <div className="card">
          <b>학생 봉사자</b>
          <p className="note">가까운 어르신을 도와드리고, 확인된 활동은 봉사·비교과 확인서로 받아요.</p>
        </div>
      </div>
      <button className="btn btn-pink" style={{ marginTop: 16 }} onClick={() => navigate('/login', { state: { from: '/help' } })}>
        로그인하고 시작하기
      </button>
    </>
  )
}
