import { useState, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useLogin, useFavorites } from '../lib/storage'
import Icon from './Icon'
import { Sheet } from './Overlay'

/** 관심 병원 별. 저장은 로그인 후에만 되므로, 로그인 전엔 이유를 먼저 알려 주고 14 로그인 화면으로 */
export default function FavButton({ id, style }: { id: number; style?: CSSProperties }) {
  const fav = useFavorites()
  const { loggedIn } = useLogin()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [asking, setAsking] = useState(false)
  const on = fav.has(id)
  return (
    <>
      <button
        className={`fav${on ? ' on' : ''}`}
        style={style}
        aria-label={on ? '관심 병원 해제' : '관심 병원 저장'}
        aria-pressed={on}
        onClick={() => (loggedIn ? fav.toggle(id) : setAsking(true))}
      >
        <Icon name={on ? 'star' : 'star-o'} size={26} />
      </button>
      {asking && (
        <Sheet title="관심 병원 저장" onClose={() => setAsking(false)}>
          <p style={{ fontSize: 18, fontWeight: 700, margin: '8px 0 18px', lineHeight: 1.5 }}>
            관심 병원을 모아 두려면
            <br />
            로그인해 주세요.
          </p>
          <button className="btn btn-pink" onClick={() => navigate('/login', { state: { from: pathname + search } })}>
            로그인하기
          </button>
          <button className="btn btn-ghost" onClick={() => setAsking(false)}>
            나중에
          </button>
        </Sheet>
      )}
    </>
  )
}
