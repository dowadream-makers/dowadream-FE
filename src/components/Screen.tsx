import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { KEYS, useStored } from '../lib/storage'
import Icon from './Icon'

/** 화면 한 장 (시안의 <section class="frame">) */
export function Screen({ home, children }: { home?: boolean; children: ReactNode }) {
  return <div className={`frame ${home ? 'home-bg' : 'soft'}`}>{children}</div>
}

/** 상단바. title이 없으면 로고(홈), back이면 뒤로 화살표 */
export function AppBar({ title, back, right }: { title?: string; back?: boolean; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="appbar">
      {title ? (
        <button className="ab-title" style={{ border: 0, background: 'none' }} onClick={() => back && goBack(navigate)} disabled={!back}>
          {back && <Icon name="back" size={26} />}
          {title}
        </button>
      ) : (
        <div className="brand">
          <Icon name="logo" size={34} height={31} />
          도와드림
        </div>
      )}
      {right}
    </header>
  )
}

/** 불러오는 중: 멈춘 게 아니라는 것이 보이게 돌아가는 표시 + 문구 */
export function LoadingState({ message = '불러오는 중이에요…' }: { message?: string }) {
  return (
    <div className="state" role="status">
      <div className="doc-spin" aria-hidden />
      <p>{message}</p>
    </div>
  )
}

/** 불러오기 실패: 문구 + 다시 시도 */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="state" role="alert">
      <p>{message}</p>
      <button className="btn btn-line btn-sm" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}

/** 앱 안에서 온 화면이 없으면(카톡 링크로 바로 들어온 경우 등) 뒤로 대신 홈으로 */
function goBack(navigate: ReturnType<typeof useNavigate>) {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
  if (idx > 0) navigate(-1)
  else navigate('/', { replace: true })
}

/** "Aa 글자 크게" 버튼. 켜면 화면 전체를 1.15배로 */
export function FontButton() {
  const [large, setLarge] = useStored(KEYS.largeText)
  return (
    <button className="font-btn" onClick={() => setLarge(large === '1' ? null : '1')} aria-pressed={large === '1'}>
      <b>Aa</b>
      {large === '1' ? '글자 보통' : '글자 크게'}
    </button>
  )
}
