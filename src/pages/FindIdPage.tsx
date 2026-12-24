import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { findId, sendFindIdCode } from '../api/auth'
import { errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { AppBar, FontButton, Screen } from '../components/Screen'

/** 아이디 찾기: 가입 이메일 → 메일로 받은 인증번호 → 아이디 보여 주기 */
export default function FindIdPage() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [found, setFound] = useState<string | null>(null)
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

  const sendCode = (e?: FormEvent) => {
    e?.preventDefault()
    if (!email.trim()) return setError('가입할 때 넣은 이메일을 넣어 주세요.')
    void run(async () => {
      await sendFindIdCode(email.trim())
      setSent(true)
      setCode('')
      setNotice('가입한 이메일이 맞으면 인증번호가 와요. 메일함을 열어 6자리 숫자를 확인해 주세요. 안 오면 이메일을 다시 확인하고 1분 뒤에 다시 받아 주세요.')
    })
  }

  const confirm = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) return setError('메일로 받은 6자리 숫자를 넣어 주세요.')
    void run(async () => setFound((await findId(email.trim(), code.trim())).loginId))
  }

  return (
    <Screen>
      <AppBar title="아이디 찾기" back right={<FontButton />} />
      <div className="content">
        <div className="steps" aria-hidden>
          <span className="on" />
          <span className={sent ? 'on' : ''} />
          <span className={found ? 'on' : ''} />
        </div>
        {found ? (
          <div className="card" style={{ textAlign: 'center', padding: '26px 18px', marginTop: 14 }}>
            <div className="round-ic" style={{ background: 'var(--teal-soft)' }}>
              <Icon name="s-ok" size={36} />
            </div>
            <div style={{ fontSize: 18, fontWeight: 700 }} className="muted">
              찾은 아이디
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, marginTop: 6, wordBreak: 'break-all' }}>{found}</div>
            <Link to="/login" replace state={{ loginId: found }} className="btn btn-pink" style={{ marginTop: 20 }}>
              이 아이디로 로그인
            </Link>
            <Link to="/find-password" replace state={{ loginId: found, email: email.trim() }} className="btn btn-ghost">
              비밀번호도 잊었어요 ›
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={sendCode} noValidate>
              <FormField
                autoFocus
                label="가입할 때 넣은 이메일"
                type="email"
                inputMode="email"
                value={email}
                onChange={(v) => {
                  setEmail(v)
                  setSent(false)
                }}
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
              <form onSubmit={confirm} noValidate>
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
                <button type="submit" className="btn btn-pink" style={{ marginTop: 14 }} disabled={busy}>
                  아이디 확인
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
