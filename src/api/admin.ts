import { ApiError, BASE_URL } from './client'
import type { ApiErrorBody, Waiting } from './types'

// 관리자 페이지(/admin) API. 운영자 토큰(12시간)은 회원 토큰과 따로 쓴다 (백엔드 docs/admin.md)

export type AdminMember = {
  id: number
  nickname: string
  provider: 'LOCAL' | 'GOOGLE' | 'KAKAO' | 'NAVER'
  loginId: string | null
  email: string | null
  createdAt: string
  lastSeenAt: string | null
  deletedAt: string | null
}

export type AdminHospital = {
  id: number
  name: string
  typeName: string | null
  address: string | null
  doctorTotal: number | null
  avgConsultMin: number
  adminWaiting: number | null
  adminUpdatedAt: string | null
  sensorWaiting: number | null
  sensorUpdatedAt: string | null
  waiting: Waiting | null
}

/** 토큰을 붙여 JSON을 주고받기 (운영자·회원 토큰 모두). 생활 도움 API도 씀 */
export async function request<T>(method: string, path: string, token: string | null, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as ApiErrorBody | null
    throw new ApiError(res.status, err?.code ?? 'UNKNOWN', err?.message?.replace(/^\w+: /, '') ?? '요청을 처리하지 못했어요.')
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

export const adminLogin = (loginId: string, password: string) =>
  request<{ token: string }>('POST', '/api/admin/login', null, { loginId, password })

export const fetchAdminMembers = (token: string, q: string, includeDeleted: boolean) =>
  request<AdminMember[]>('GET', `/api/admin/members?q=${encodeURIComponent(q)}&includeDeleted=${includeDeleted}`, token)

export const renameMember = (token: string, id: number, nickname: string) =>
  request<AdminMember>('PUT', `/api/admin/members/${id}/nickname`, token, { nickname })

export const withdrawMember = (token: string, id: number) => request<void>('DELETE', `/api/admin/members/${id}`, token)

export const fetchAdminHospitals = (token: string, q: string) =>
  request<AdminHospital[]>('GET', `/api/admin/hospitals?q=${encodeURIComponent(q)}`, token)

export const setHospitalWaiting = (token: string, id: number, people: number | null) =>
  request<AdminHospital>('PUT', `/api/admin/hospitals/${id}/waiting`, token, { people })

export const setConsultMinutes = (token: string, id: number, avgConsultMin: number) =>
  request<AdminHospital>('PUT', `/api/admin/hospitals/${id}/consult-minutes`, token, { avgConsultMin })

/** 운영자 계정. hospitalId가 null이면 전체 관리자, 있으면 그 병원 직원 계정 */
export type AdminAccount = {
  id: number
  loginId: string
  hospitalId: number | null
  hospitalName: string | null
}

export const fetchAdminMe = (token: string) => request<AdminAccount>('GET', '/api/admin/me', token)

export const fetchAdminAccounts = (token: string) => request<AdminAccount[]>('GET', '/api/admin/accounts', token)

export const createAdminAccount = (token: string, loginId: string, password: string, hospitalId: number) =>
  request<AdminAccount>('POST', '/api/admin/accounts', token, { loginId, password, hospitalId })

export const changeAdminPassword = (token: string, id: number, password: string) =>
  request<void>('PUT', `/api/admin/accounts/${id}/password`, token, { password })

export const deleteAdminAccount = (token: string, id: number) => request<void>('DELETE', `/api/admin/accounts/${id}`, token)

export type DocumentStats = {
  aiAvailable: boolean
  limitPerHour: number
  members14d: number
  days: { date: string; text: number; image: number; failed: number; avgSeconds: number | null }[]
}

export const fetchDocumentStats = (token: string) => request<DocumentStats>('GET', '/api/admin/documents/stats', token)
