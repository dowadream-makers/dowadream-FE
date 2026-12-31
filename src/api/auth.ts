import { BASE_URL, getJson, request } from './client'
import type { LoginProvider } from '../lib/storage'

export type Me = {
  id: number
  nickname: string
  provider: 'LOCAL' | 'GOOGLE' | 'KAKAO' | 'NAVER'
  loginId: string | null
  createdAt: string
}

/** 이 주소로 브라우저를 보내면 서버가 각 회사 로그인 화면으로 넘겨 준다 */
export const loginStartUrl = (provider: LoginProvider) => `${BASE_URL}/api/auth/${provider}/start`

const post = <T>(path: string, body: unknown, fallback: string) => request<T>('POST', path, null, body, fallback)

/** 서버에 키가 설정된 로그인만 */
export const fetchProviders = () => getJson<LoginProvider[]>('/api/auth/providers')

export const fetchMe = (token: string) => request<Me>('GET', '/api/me', token, undefined, '로그인 정보를 확인하지 못했어요.')

// ── 아이디·비밀번호 (백엔드 docs/account-login.md) ──

export const LOGIN_ID_RULE = /^[A-Za-z0-9_]{4,20}$/
/** 아이디 칸에 한글 자판으로 친 글자가 들어갔는지 (바로 알려 주려고) */
export const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
export const HANGUL_ID_MSG = '한글이 들어갔어요. 영어 자판으로 바꿔 주세요.'

export async function isLoginIdAvailable(loginId: string): Promise<boolean> {
  return (await getJson<{ available: boolean }>('/api/auth/login-id/available', { loginId })).available
}

export const signUp = (body: { loginId: string; password: string; email: string; nickname?: string }) =>
  post<{ token: string }>('/api/auth/signup', body, '가입하지 못했어요. 잠시 뒤 다시 시도해 주세요.')

export const loginWithId = (loginId: string, password: string) =>
  post<{ token: string }>('/api/auth/login', { loginId, password }, '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.')

export const sendFindIdCode = (email: string) =>
  post<void>('/api/auth/find-id/code', { email }, '인증번호를 보내지 못했어요.')

export const findId = (email: string, code: string) =>
  post<{ loginId: string; createdAt: string }>('/api/auth/find-id', { email, code }, '아이디를 찾지 못했어요.')

export const sendResetCode = (loginId: string, email: string) =>
  post<void>('/api/auth/password-reset/code', { loginId, email }, '인증번호를 보내지 못했어요.')

export const resetPassword = (body: { loginId: string; email: string; code: string; newPassword: string }) =>
  post<void>('/api/auth/password-reset', body, '비밀번호를 바꾸지 못했어요.')

/** 탈퇴: 서버가 이름·아이디·이메일 등을 지움. 되돌릴 수 없음 */
export const withdraw = (token: string) =>
  request<void>('DELETE', '/api/me', token, undefined, '탈퇴하지 못했어요. 잠시 뒤 다시 해 주세요.')

export const updateNickname = (token: string, nickname: string) =>
  request<Me>('PUT', '/api/me/nickname', token, { nickname }, '닉네임을 바꾸지 못했어요.')
