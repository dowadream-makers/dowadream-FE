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

export const setConsultMinutes = (token: string, id: number, avgConsultMin: number, basis?: ConsultBasis) =>
  request<AdminHospital>('PUT', `/api/admin/hospitals/${id}/consult-minutes`, token, { avgConsultMin, basis })

// ── 병원 전용 페이지(/hospital, 12/18). 병원 계정은 자기 병원만 ──

/** 한 분 진료 시간을 맞춘 근거. 병원 기록 파일 내용은 서버로 보내지 않고 숫자만 */
export type ConsultBasis = {
  method: 'MANUAL' | 'DAILY' | 'FILE'
  count?: number | null
  from?: string | null // YYYY-MM-DD
  to?: string | null
  updatedAt?: string | null // 응답에만
}

export type DeviceMode = 'NORMAL' | 'DEMO'

export type AdminDevice = {
  id: string
  roomName: string | null
  mode: DeviceMode
  online: boolean
  lastSeenAt: string | null
  lastWaiting: number | null
  fwVersion: string | null
  lastRssi: number | null
}

export type HospitalPageData = {
  hospital: AdminHospital
  overrideMinutes: number | null
  overrideUntil: string | null
  waitingFactor: number
  consultBasis: ConsultBasis | null
  devices: AdminDevice[]
  isSuper: boolean
}

export const fetchHospitalPage = (token: string, id: number) =>
  request<HospitalPageData>('GET', `/api/admin/hospitals/${id}/page`, token)

/** minutes가 null이면 풀기. holdMinutes: 30·60·120 */
export const setWaitOverride = (token: string, id: number, minutes: number | null, holdMinutes = 30) =>
  request<HospitalPageData>('PUT', `/api/admin/hospitals/${id}/override`, token, { minutes, holdMinutes })

export const setWaitingFactor = (token: string, id: number, waitingFactor: number) =>
  request<HospitalPageData>('PUT', `/api/admin/hospitals/${id}/waiting-factor`, token, { waitingFactor })

export const createDevice = (token: string, hospitalId: number, roomName: string) =>
  request<{ device: AdminDevice; key: string }>('POST', `/api/admin/hospitals/${hospitalId}/devices`, token, { roomName })

export const renameDevice = (token: string, deviceId: string, roomName: string) =>
  request<void>('PUT', `/api/admin/devices/${encodeURIComponent(deviceId)}`, token, { roomName })

export const renewDeviceKey = (token: string, deviceId: string) =>
  request<{ key: string }>('POST', `/api/admin/devices/${encodeURIComponent(deviceId)}/key`, token)

export const deleteDevice = (token: string, deviceId: string) =>
  request<void>('DELETE', `/api/admin/devices/${encodeURIComponent(deviceId)}`, token)

export const setDeviceMode = (token: string, deviceId: string, mode: DeviceMode) =>
  request<void>('PUT', `/api/admin/devices/${encodeURIComponent(deviceId)}/mode`, token, { mode })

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
