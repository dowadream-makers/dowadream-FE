import { useState, type FormEvent, type ReactNode } from 'react'
import { adminLogin } from '../../api/admin'
import FormField from '../../components/FormField'
import Icon from '../../components/Icon'
import { useAction } from '../../lib/useAction'

/** 운영자·병원 계정 로그인. 두 화면은 이름표(badge)와 안내 문구만 다름 */
export default function AdminLogin({ badge, note, onLogin }: { badge: string; note: ReactNode; onLogin: (token: string) => void }) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => onLogin((await adminLogin(loginId, password)).token))
  }

  return (
    <div className="admin admin-login">
      <form className="card" onSubmit={submit}>
        <div className="brand" style={{ justifyContent: 'center' }}>
          <Icon name="logo" size={34} height={31} />
          도와드림 <span className="pill pill-blush">{badge}</span>
        </div>
        <p className="muted" style={{ textAlign: 'center', margin: '8px 0 4px', fontWeight: 600 }}>
          {note}
        </p>
        <FormField label="아이디" value={loginId} onChange={setLoginId} autoComplete="username" />
        <FormField label="비밀번호" type="password" value={password} onChange={setPassword} autoComplete="current-password" error={error} />
        <button className="btn btn-pink" style={{ marginTop: 20 }} disabled={busy || !loginId || !password}>
          {busy ? '확인 중…' : '로그인'}
        </button>
      </form>
    </div>
  )
}
