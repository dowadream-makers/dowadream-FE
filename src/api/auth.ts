import { ApiError, BASE_URL } from './client'
import type { ApiErrorBody } from './types'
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

async function failed(res: Response, fallback: string): Promise<never> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null
  // 형식 오류(400)는 서버가 "필드: 안내"로 보내므로 안내 문장만 보여 준다
  const message = body?.message?.replace(/^\w+: /, '') ?? fallback
  throw new ApiError(res.status, body?.code ?? 'UNKNOWN', message)
}

async function post<T>(path: string, body: unknown, fallback: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) return failed(res, fallback)
  return (res.status === 204 ? undefined : await res.json()) as T
}

/** 서버에 키가 설정된 로그인만 */
export async function fetchProviders(): Promise<LoginProvider[]> {
  const res = await fetch(`${BASE_URL}/api/auth/providers`)
  if (!res.ok) throw new ApiError(res.status, 'UNKNOWN', '로그인 방법을 불러오지 못했어요.')
  return res.json() as Promise<LoginProvider[]>
}

export async function fetchMe(token: string): Promise<Me> {
  const res = await fetch(`${BASE_URL}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) return failed(res, '로그인 정보를 확인하지 못했어요.')
  return res.json() as Promise<Me>
}

// ── 아이디·비밀번호 (백엔드 docs/account-login.md) ──

export const LOGIN_ID_RULE = /^[A-Za-z0-9_]{4,20}$/
/** 아이디 칸에 한글 자판으로 친 글자가 들어갔는지 (바로 알려 주려고) */
export const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
export const HANGUL_ID_MSG = '한글이 들어갔어요. 영어 자판으로 바꿔 주세요.'

export async function isLoginIdAvailable(loginId: string): Promise<boolean> {
  const res = await fetch(`${BASE_URL}/api/auth/login-id/available?loginId=${encodeURIComponent(loginId)}`)
  if (!res.ok) return failed(res, '아이디를 확인하지 못했어요.')
  return ((await res.json()) as { available: boolean }).available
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
export async function withdraw(token: string): Promise<void> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}/api/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) return failed(res, '탈퇴하지 못했어요. 잠시 뒤 다시 해 주세요.')
}

export async function updateNickname(token: string, nickname: string): Promise<Me> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}/api/me/nickname`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ nickname }),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) return failed(res, '닉네임을 바꾸지 못했어요.')
  return res.json() as Promise<Me>
}
