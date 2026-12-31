import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { errorMessage } from '../../api/client'
import { CREDIT_NAMES, fetchHelpProfile, fetchMyActivities, meetText, SCHOOL_LEVELS } from '../../api/help'
import Icon from '../../components/Icon'
import { AppBar, ErrorState, LoadingState, Screen } from '../../components/Screen'
import { useLogin } from '../../lib/storage'

/**
 * 학생 봉사 활동 확인서 (12/7 회의: 학교에 좋은 레퍼런스로 → 중·고 봉사점수, 대학 비교과).
 * 운영자가 확인한 활동만 들어간다. 공식 봉사시간 인증(1365·VMS)이 아니라 학교에 낼 참고 자료.
 * 인쇄하면 앱 틀(상단바·버튼)은 빠지고 확인서만 나온다.
 */
export default function HelpCertificatePage() {
  const { info } = useLogin()
  const [issued] = useState(() => new Date().toLocaleDateString('ko-KR'))
  const token = info?.token ?? ''
  const profile = useQuery({ queryKey: ['help', 'profile', token], queryFn: () => fetchHelpProfile(token), enabled: !!info })
  const list = useQuery({ queryKey: ['help', 'activities', token], queryFn: () => fetchMyActivities(token), enabled: !!info })
  if (!info) return <Navigate to="/help" replace />

  const rows = (list.data ?? []).filter((r) => r.status === 'CONFIRMED').sort((a, b) => a.meetAt.localeCompare(b.meetAt))
  const total = rows.reduce((s, r) => s + Number(r.hours ?? 0), 0)
  const level = profile.data?.schoolLevel ?? 'UNIV'

  return (
    <Screen>
      <div className="no-print">
        <AppBar title="활동 확인서" back />
      </div>
      <div className="content">
        {list.isPending || profile.isPending ? (
          <LoadingState />
        ) : list.isError || profile.isError ? (
          <ErrorState
            message={errorMessage(list.error ?? profile.error)}
            onRetry={() => {
              void list.refetch()
              void profile.refetch()
            }}
          />
        ) : (
          <>
            <article className="cert">
              <div className="cert-brand">
                <Icon name="logo" size={30} height={28} /> 도와드림
              </div>
              <h1>{CREDIT_NAMES[level]} 확인서</h1>
              <dl>
                <div>
                  <dt>이름</dt>
                  <dd>{info.nickname}</dd>
                </div>
                <div>
                  <dt>학교</dt>
                  <dd>
                    {profile.data?.schoolName} ({SCHOOL_LEVELS[level]})
                  </dd>
                </div>
                <div>
                  <dt>활동 내용</dt>
                  <dd>노원구 어르신 생활 도움 (병원 동행·서류 발급·휴대폰 사용 등)</dd>
                </div>
                <div>
                  <dt>합계</dt>
                  <dd>
                    {rows.length}회 · {total}시간
                  </dd>
                </div>
              </dl>
              <table>
                <thead>
                  <tr>
                    <th>날짜</th>
                    <th>내용</th>
                    <th>장소</th>
                    <th>시간</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{meetText(r.meetAt)}</td>
                      <td>{r.kindName}</td>
                      <td>{r.place}</td>
                      <td>{r.hours}시간</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="cert-foot">
                위 활동은 도와드림 운영팀이 확인했습니다.
                <br />
                발급일 {issued} · 도와드림 (인덕대학교 지역문제해결 메이커톤)
              </p>
              <p className="cert-note">
                이 확인서는 1365 자원봉사포털·VMS 같은 공식 봉사시간 인증이 아니에요. 학교에서 인정하는지는 학교 기준을 확인해 주세요.
              </p>
            </article>
            <button className="btn btn-pink no-print" style={{ marginTop: 16 }} onClick={() => window.print()} disabled={rows.length === 0}>
              인쇄 · PDF로 저장
            </button>
          </>
        )}
      </div>
    </Screen>
  )
}
