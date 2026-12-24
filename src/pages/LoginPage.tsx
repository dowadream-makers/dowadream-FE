import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { errorMessage } from '../api/client'
import { fetchProviders, HANGUL, HANGUL_ID_MSG, loginStartUrl, loginWithId } from '../api/auth'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { AppBar, FontButton, Screen } from '../components/Screen'
import { rememberLoginReturn, useFinishLogin } from '../lib/finishLogin'
import { useLogin, type LoginProvider } from '../lib/storage'

const BUTTONS: { provider: LoginProvider; label: string; className: string; logo: ReactNode }[] = [
  {
    provider: 'kakao',
    label: '카카오로 시작하기',
    className: 'btn btn-kakao',
    logo: (
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#000" d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-1 3.6c-.1.3.3.6.6.4l4.3-2.8c.3 0 .6.1.9.1 5 0 9-3.1 9-7s-4-7.3-9-7.3z" />
      </svg>
    ),
  },
  {
    provider: 'naver',
    label: '네이버로 시작하기',
    className: 'btn btn-naver',
    logo: (
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path fill="#fff" d="M13.6 10.7 6.1 0H0v20h6.4V9.3L13.9 20H20V0h-6.4z" />
      </svg>
    ),
  },
  {
    provider: 'google',
    label: '구글로 시작하기',
    className: 'btn btn-google',
    logo: (
      <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z" />
        <path fill="#FBBC05" d="M10.4 28.8c-.5-1.5-.8-3.1-.8-4.8s.3-3.3.8-4.8l-7.8-6C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
      </svg>
    ),
  },
]

/**
 * 14 로그인: 위에 아이디·비밀번호, 그 아래 아이디 찾기 · 비밀번호 찾기 · 회원가입,
 * 그 아래 간편 로그인(카카오·네이버·구글 중 서버에 키가 있는 것만), 맨 아래 로그인 없이 쓰기
 */
export default function LoginPage() {
  const state = useLocation().state as { from?: string; loginId?: string } | null
  const providers = useQuery({ queryKey: ['auth-providers'], queryFn: fetchProviders, staleTime: 10 * 60_000 })
  const shown = BUTTONS.filter((b) => providers.data?.includes(b.provider))
  const finishLogin = useFinishLogin()
  const [loginId, setLoginId] = useState(state?.loginId ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // 이미 로그인한 채로 들어왔을 때만 (여기서 막 로그인한 경우는 finishLogin이 옮김)
  const { loggedIn } = useLogin()
  const [already] = useState(loggedIn)

  // 회원가입·찾기 화면을 다녀와도 로그인 뒤 원래 화면으로 돌아가게 (찾기에서 돌아온 경우엔 그대로 둠)
  useEffect(() => {
    if (state?.loginId === undefined) rememberLoginReturn(state?.from)
  }, [state])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!loginId.trim() || !password) {
      setError('아이디와 비밀번호를 넣어 주세요.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { token } = await loginWithId(loginId.trim(), password)
      await finishLogin(token)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (already) return <Navigate to={state?.from ?? '/my'} replace />

  return (
    <Screen>
      <AppBar title="로그인" back right={<FontButton />} />
      <div className="content" style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ textAlign: 'center', margin: '18px 0 6px' }}>
          <Icon name="logo" size={64} height={58} />
          <h2 style={{ fontSize: 24, fontWeight: 900, marginTop: 10, lineHeight: 1.35 }}>
            로그인하지 않아도
            <br />
            병원을 찾을 수 있어요
          </h2>
          <p className="muted" style={{ fontSize: 17, marginTop: 6, fontWeight: 600 }}>
            관심 병원, 문서 쉽게 보기, 생활 도움을 쓸 때만 로그인해 주세요.
          </p>
        </div>

        <form onSubmit={submit} noValidate>
          <FormField
            label="아이디"
            value={loginId}
            onChange={setLoginId}
            autoComplete="username"
            autoCapitalize="none"
            placeholder="아이디"
            error={HANGUL.test(loginId) ? HANGUL_ID_MSG : undefined}
          />
          <FormField
            label="비밀번호"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="비밀번호"
          />
          {error && <div className="form-err" role="alert">{error}</div>}
          <button type="submit" className="btn btn-pink" style={{ marginTop: 18 }} disabled={busy}>
            {busy ? '로그인하는 중…' : '로그인'}
          </button>
        </form>

        <nav className="link-row" aria-label="계정 찾기와 회원가입">
          <Link to="/find-id">아이디 찾기</Link>
          <span className="sep" aria-hidden />
          <Link to="/find-password">비밀번호 찾기</Link>
          <span className="sep" aria-hidden />
          <Link to="/signup" style={{ color: 'var(--pink-ink)' }}>
            회원가입
          </Link>
        </nav>

        {shown.length > 0 && (
          <>
            <div className="divider">쓰던 계정으로 간편 로그인</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {shown.map((b) => (
                <a key={b.provider} className={b.className} href={loginStartUrl(b.provider)}>
                  {b.logo}
                  {b.label}
                </a>
              ))}
            </div>
          </>
        )}

        <Link to="/hospitals" className="btn btn-ghost" style={{ marginTop: 14 }}>
          로그인 없이 병원 찾기 ›
        </Link>
      </div>
    </Screen>
  )
}
