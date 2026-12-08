import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { HANGUL, HANGUL_ID_MSG, isLoginIdAvailable, LOGIN_ID_RULE, signUp } from '../api/auth'
import { errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { AppBar, FontButton, Screen } from '../components/Screen'
import { useFinishLogin } from '../lib/finishLogin'

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type IdCheck = { id: string; available: boolean } | null

/** 회원가입: ① 아이디·비밀번호 ② 이메일·부를 이름. 가입하면 바로 로그인된다 */
export default function SignupPage() {
  const finishLogin = useFinishLogin()
  const [step, setStep] = useState<1 | 2>(1)
  const [nickname, setNickname] = useState('')
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [email, setEmail] = useState('')
  const [idCheck, setIdCheck] = useState<IdCheck>(null)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const id = loginId.trim()
  const idError = HANGUL.test(id) ? HANGUL_ID_MSG : !id ? '아이디를 넣어 주세요.' : !LOGIN_ID_RULE.test(id) ? '영문·숫자 4~20자로 넣어 주세요.' : idCheck?.id === id && !idCheck.available ? '이미 쓰고 있는 아이디예요.' : null
  const pwError = password.length < 8 ? '비밀번호는 8자 이상 넣어 주세요.' : password.length > 64 ? '비밀번호는 64자까지 넣어 주세요.' : null
  const pw2Error = password2 !== password ? '위 비밀번호와 똑같이 넣어 주세요.' : null
  const emailError = !EMAIL_RULE.test(email.trim()) ? '이메일 주소를 바르게 넣어 주세요.' : null

  const checkId = async () => {
    if (!LOGIN_ID_RULE.test(id) || idCheck?.id === id) return
    try {
      setIdCheck({ id, available: await isLoginIdAvailable(id) })
    } catch {
      // 확인하지 못하면 가입할 때 서버가 다시 확인
    }
  }

  const next = () => {
    setTried(true)
    if (idError || pwError || pw2Error) return
    setTried(false)
    setStep(2)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (step === 1) return next()
    setTried(true)
    if (idError || pwError || pw2Error || emailError) return
    setBusy(true)
    setError(null)
    try {
      const { token } = await signUp({ loginId: id, password, email: email.trim(), nickname: nickname.trim() || undefined })
      await finishLogin(token)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  // 칸을 떠났거나 가입하기를 누른 뒤에만 오류를 보여 줌
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const show = (name: string, err: string | null) => ((tried || touched[name]) && err) || undefined
  const blur = (name: string) => () => setTouched((t) => ({ ...t, [name]: true }))

  return (
    <Screen>
      <AppBar title="회원가입" back right={<FontButton />} />
      <form className="content" onSubmit={submit} noValidate>
        <div className="steps" aria-hidden>
          <span className="on" />
          <span className={step === 2 ? 'on' : ''} />
        </div>
        <p className="note">2단계 중 {step}단계 · {step === 1 ? '아이디와 비밀번호' : '이메일과 부를 이름'}</p>
        {step === 1 && (
          <>
            <FormField
              label="아이디"
              value={loginId}
              onChange={(v) => setLoginId(v)}
              onBlur={() => {
                blur('id')()
                void checkId()
              }}
              autoComplete="username"
              autoCapitalize="none"
              maxLength={20}
              placeholder="영문·숫자 4~20자"
              error={HANGUL.test(loginId) ? HANGUL_ID_MSG : show('id', idError)}
              hint={idCheck?.id === id && idCheck.available ? <span className="form-ok">쓸 수 있는 아이디예요.</span> : '영문·숫자 4~20자'}
            />
            <FormField
              label="비밀번호"
              type="password"
              value={password}
              onChange={setPassword}
              onBlur={blur('pw')}
              autoComplete="new-password"
              placeholder="8자 이상"
              error={show('pw', pwError)}
              hint="8자 이상"
            />
            <FormField
              label="비밀번호 한 번 더"
              type="password"
              value={password2}
              onChange={setPassword2}
              onBlur={blur('pw2')}
              autoComplete="new-password"
              placeholder="같은 비밀번호"
              error={show('pw2', pw2Error)}
            />
          </>
        )}
        {step === 2 && (
          <>
            <div className="tip" style={{ marginTop: 12 }}>
              <Icon name="shield" style={{ flex: 'none' }} />
              <span>전화번호는 받지 않아요. 이메일은 아이디·비밀번호를 잊었을 때만 써요.</span>
            </div>
            <FormField
              label="이메일"
              type="email"
              inputMode="email"
              value={email}
              onChange={setEmail}
              onBlur={blur('email')}
              autoComplete="email"
              autoCapitalize="none"
              placeholder="예) nowon@naver.com"
              error={show('email', emailError)}
              hint="아이디·비밀번호를 잊었을 때 인증번호를 받을 곳이에요."
            />
            <FormField
              label="부를 이름 (안 넣어도 돼요)"
              value={nickname}
              onChange={setNickname}
              maxLength={20}
              autoComplete="nickname"
              placeholder="예) 김순자"
            />
          </>
        )}

        {error && (
          <div className="form-err" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        )}
        {step === 2 && (
          <p className="note" style={{ marginTop: 16 }}>
            가입하면 <Link to="/terms#service" className="terms-see">이용약관</Link>과 <Link to="/terms#privacy" className="terms-see">개인정보 처리 안내</Link>에
            동의한 것으로 봐요.
          </p>
        )}
        <button type="submit" className="btn btn-pink" style={{ marginTop: 20, marginBottom: 12 }} disabled={busy}>
          {step === 1 ? '다음' : busy ? '가입하는 중…' : '가입하기'}
        </button>
        {step === 2 && (
          <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
            이전 단계로
          </button>
        )}
      </form>
    </Screen>
  )
}
