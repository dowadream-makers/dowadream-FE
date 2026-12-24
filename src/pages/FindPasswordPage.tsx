import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { resetPassword, sendResetCode } from '../api/auth'
import { errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { AppBar, FontButton, Screen } from '../components/Screen'

/** 비밀번호 찾기: 아이디·가입 이메일 → 메일로 받은 인증번호 + 새 비밀번호 → 완료 */
export default function FindPasswordPage() {
  const prefill = useLocation().state as { loginId?: string; email?: string } | null
  const [loginId, setLoginId] = useState(prefill?.loginId ?? '')
  const [email, setEmail] = useState(prefill?.email ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await job()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = (e: FormEvent) => {
    e.preventDefault()
    if (!loginId.trim() || !email.trim()) return setError('아이디와 가입할 때 넣은 이메일을 넣어 주세요.')
    void run(async () => {
      await sendResetCode(loginId.trim(), email.trim())
      setSent(true)
      setCode('')
      setNotice('아이디와 이메일이 맞으면 인증번호가 와요. 메일함을 열어 6자리 숫자를 확인해 주세요. 안 오면 아이디와 이메일을 다시 확인하고 1분 뒤에 다시 받아 주세요.')
    })
  }

  const change = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('메일로 받은 6자리 숫자를 넣어 주세요.')
    if (password.length < 8 || password.length > 64) return setError('새 비밀번호는 8~64자로 넣어 주세요.')
    if (password !== password2) return setError('새 비밀번호를 두 번 똑같이 넣어 주세요.')
    void run(async () => {
      await resetPassword({ loginId: loginId.trim(), email: email.trim(), code, newPassword: password })
      setDone(true)
    })
  }

  const edited = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setSent(false)
  }

  return (
    <Screen>
      <AppBar title="비밀번호 찾기" back right={<FontButton />} />
      <div className="content">
        <div className="steps" aria-hidden>
          <span className="on" />
          <span className={sent ? 'on' : ''} />
          <span className={done ? 'on' : ''} />
        </div>
        {done ? (
          <div className="card" style={{ textAlign: 'center', padding: '26px 18px', marginTop: 14 }}>
            <div className="round-ic" style={{ background: 'var(--teal-soft)' }}>
              <Icon name="s-ok" size={36} />
            </div>
            <div style={{ fontSize: 22, fontWeight: 900 }}>비밀번호를 바꿨어요</div>
            <p className="muted" style={{ fontSize: 17, fontWeight: 600, marginTop: 6 }}>
              새 비밀번호로 로그인해 주세요.
            </p>
            <Link to="/login" replace state={{ loginId: loginId.trim() }} className="btn btn-pink" style={{ marginTop: 18 }}>
              로그인하러 가기
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={sendCode} noValidate>
              <FormField
                label="아이디"
                value={loginId}
                onChange={edited(setLoginId)}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="아이디"
                hint={
                  <>
                    아이디도 모르면 <Link to="/find-id" style={{ color: 'var(--teal-ink)', fontWeight: 800 }}>아이디 찾기</Link>
                  </>
                }
              />
              <FormField
                label="가입할 때 넣은 이메일"
                type="email"
                inputMode="email"
                value={email}
                onChange={edited(setEmail)}
                autoComplete="email"
                autoCapitalize="none"
                placeholder="예) nowon@naver.com"
              />
              <button type="submit" className={`btn ${sent ? 'btn-line' : 'btn-pink'}`} style={{ marginTop: 14 }} disabled={busy}>
                {sent ? '인증번호 다시 받기' : '인증번호 받기'}
              </button>
            </form>
            {notice && <div className="form-ok" role="status">{notice}</div>}
            {sent && (
              <form onSubmit={change} noValidate>
                <FormField
                  autoFocus
                  label="인증번호 6자리"
                  value={code}
                  onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  hint="메일이 안 보이면 스팸함도 봐 주세요. 10분 동안 쓸 수 있어요."
                />
                <FormField label="새 비밀번호" type="password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="8자 이상" />
                <FormField label="새 비밀번호 한 번 더" type="password" value={password2} onChange={setPassword2} autoComplete="new-password" placeholder="같은 비밀번호" />
                <button type="submit" className="btn btn-pink" style={{ marginTop: 14 }} disabled={busy}>
                  비밀번호 바꾸기
                </button>
              </form>
            )}
            {error && (
              <div className="form-err" role="alert">
                {error}
              </div>
            )}
          </>
        )}
      </div>
    </Screen>
  )
}
