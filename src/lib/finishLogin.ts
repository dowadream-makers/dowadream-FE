import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { fetchMe } from '../api/auth'
import { useLogin, type LoginInfo } from './storage'

/** 로그인 끝나고 돌아갈 화면 (회사 로그인 화면·회원가입·찾기 화면을 다녀오는 동안 기억) */
export const LOGIN_RETURN_KEY = 'dowadream.loginReturn'

export function rememberLoginReturn(to: string | undefined) {
  try {
    sessionStorage.setItem(LOGIN_RETURN_KEY, to ?? '/my')
  } catch {
    // 저장하지 못하면 내 정보 화면으로 돌아감
  }
}

/** 회원 토큰을 받은 뒤: 내 정보를 확인해 저장하고, 로그인 전에 있던 화면으로 돌아감 */
export function useFinishLogin() {
  const { login } = useLogin()
  const navigate = useNavigate()
  return useCallback(
    async (token: string) => {
      const me = await fetchMe(token)
      login({ token, nickname: me.nickname, provider: me.provider.toLowerCase() as LoginInfo['provider'] })
      let to = '/my'
      try {
        to = sessionStorage.getItem(LOGIN_RETURN_KEY) ?? '/my'
        sessionStorage.removeItem(LOGIN_RETURN_KEY)
      } catch {
        // 기본 화면으로
      }
      navigate(to, { replace: true })
    },
    [login, navigate],
  )
}
