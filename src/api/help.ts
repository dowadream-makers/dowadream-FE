import { request } from './client'

// 생활 도움 ↔ 학생 봉사 연결 (백엔드 docs/help.md). 회원 토큰이 필요하다

export type HelpRole = 'ELDER' | 'STUDENT'
export type SchoolLevel = 'UNIV' | 'HIGH' | 'MIDDLE'
export type HelpKind = 'HOSPITAL' | 'PAPER' | 'PHONE' | 'OTHER'
export type HelpStatus = 'OPEN' | 'MATCHED' | 'DONE' | 'CONFIRMED' | 'CANCELED'

/** 학생 봉사자 확인 상태. APPROVED만 어르신 요청을 보고 수락할 수 있음 */
export type HelperStatus = 'PENDING' | 'APPROVED' | 'BLOCKED'

export type HelpProfile = {
  role: HelpRole | null
  schoolName: string | null
  schoolLevel: SchoolLevel | null
  helperStatus: HelperStatus | null
}

export type HelpRequest = {
  id: number
  kind: HelpKind
  kindName: string
  memo: string | null
  place: string
  meetAt: string
  status: HelpStatus
  distanceM: number | null
  /** 만날 곳 대략 좌표. 연결된 학생·운영자·본인만 */
  lat?: number | null
  lng?: number | null
  requesterName: string | null
  contact: string | null
  helper: { id: number; nickname: string; schoolName: string | null; schoolLevel: SchoolLevel | null } | null
  doneAt: string | null
  confirmedAt: string | null
  hours: number | null
  createdAt: string
}

export type HelpStudent = {
  id: number
  nickname: string
  schoolName: string | null
  schoolLevel: SchoolLevel | null
  active: number
  confirmed: number
  totalHours: number
  helperStatus: HelperStatus
}

export type ReportReason = 'NO_SHOW' | 'MONEY' | 'RUDE' | 'OTHER'

export type HelpReport = {
  id: number
  reasonName: string
  reporterRole: HelpRole
  createdAt: string
  handledAt: string | null
  request: HelpRequest
}

export const SCHOOL_LEVELS: Record<SchoolLevel, string> = { UNIV: '대학교', HIGH: '고등학교', MIDDLE: '중학교' }
/** 학교에 낼 때 부르는 이름 */
export const CREDIT_NAMES: Record<SchoolLevel, string> = { UNIV: '비교과 활동', HIGH: '봉사 활동', MIDDLE: '봉사 활동' }
export const STATUS_NAMES: Record<HelpStatus, string> = {
  OPEN: '학생을 찾는 중',
  MATCHED: '학생 연결됨',
  DONE: '도움 마침 (확인 중)',
  CONFIRMED: '활동 확인됨',
  CANCELED: '취소됨',
}

export const fetchHelpProfile = (token: string) => request<HelpProfile>('GET', '/api/help/profile', token)
export const saveHelpProfile = (token: string, p: { role: HelpRole; schoolName?: string; schoolLevel?: SchoolLevel }) =>
  request<HelpProfile>('PUT', '/api/help/profile', token, p)

export const createHelpRequest = (
  token: string,
  body: { kind: HelpKind; place: string; meetAt: string; memo?: string; contact?: string; lat?: number; lng?: number },
) => request<HelpRequest>('POST', '/api/help/requests', token, body)
export const fetchMyHelpRequests = (token: string) => request<HelpRequest[]>('GET', '/api/help/requests/mine', token)
export const cancelHelpRequest = (token: string, id: number) => request<HelpRequest>('POST', `/api/help/requests/${id}/cancel`, token)

export const fetchOpenHelpRequests = (token: string, lat?: number, lng?: number) =>
  request<HelpRequest[]>('GET', `/api/help/open${lat !== undefined && lng !== undefined ? `?lat=${lat}&lng=${lng}` : ''}`, token)
export const acceptHelpRequest = (token: string, id: number) => request<HelpRequest>('POST', `/api/help/requests/${id}/accept`, token)
export const giveUpHelpRequest = (token: string, id: number) => request<HelpRequest>('POST', `/api/help/requests/${id}/give-up`, token)
export const doneHelpRequest = (token: string, id: number) => request<HelpRequest>('POST', `/api/help/requests/${id}/done`, token)
export const reportHelp = (token: string, id: number, reason: ReportReason) =>
  request<void>('POST', `/api/help/requests/${id}/report`, token, { reason })
export const fetchMyActivities = (token: string) => request<HelpRequest[]>('GET', '/api/help/activities', token)

// 운영자
export const fetchAdminHelpRequests = (token: string) => request<HelpRequest[]>('GET', '/api/admin/help/requests', token)
export const fetchAdminHelpStudents = (token: string) => request<HelpStudent[]>('GET', '/api/admin/help/students', token)
export const adminSetHelper = (token: string, id: number, action: 'approve' | 'block') =>
  request<void>('POST', `/api/admin/help/students/${id}/${action}`, token)
export const fetchAdminHelpReports = (token: string) => request<HelpReport[]>('GET', '/api/admin/help/reports', token)
export const adminHandleReport = (token: string, id: number) => request<void>('POST', `/api/admin/help/reports/${id}/handled`, token)
export const adminAssignHelp = (token: string, id: number, helperId: number) =>
  request<HelpRequest>('POST', `/api/admin/help/requests/${id}/assign`, token, { helperId })
export const adminConfirmHelp = (token: string, id: number, hours: number, note?: string) =>
  request<HelpRequest>('POST', `/api/admin/help/requests/${id}/confirm`, token, { hours, note })
export const adminCancelHelp = (token: string, id: number) => request<HelpRequest>('POST', `/api/admin/help/requests/${id}/cancel`, token)

/** "12월 10일 (수) 오전 10:00" */
export function meetText(iso: string): string {
  const d = new Date(iso)
  const date = d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })
  const time = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
  return `${date} ${time}`
}
