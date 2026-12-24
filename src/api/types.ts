// 서버 응답 타입. 백엔드 docs/fe-integration.md 3장과 같아야 합니다.

export type CrowdLevel = 'RELAXED' | 'NORMAL' | 'BUSY' | 'FULL'

export interface Waiting {
  people: number | null // 병원 안내(HOSPITAL)만 있고 인원 정보가 없으면 null
  minutes: number
  level: CrowdLevel
  source: 'ADMIN' | 'SENSOR' | 'HOSPITAL' // HOSPITAL = 병원이 잠깐 정한 예상 시간(병원 안내)
  updatedAt: string // ISO, UTC
}

export interface Hospital {
  id: number
  name: string
  deptName: string | null
  departments: string[]
  typeName: string | null
  phone: string | null
  address: string | null
  lat: number | null
  lng: number | null
  specialistTotal: number | null // 병원 전체
  deptSpecialistCount?: number | null // deptName 진료과만. 예전 서버엔 없음
  distanceM: number | null
  waiting: Waiting | null // null = 정보 없음
  demo: boolean
}

export interface Symptom {
  id: number
  name: string
  category: string // 부위 이름 (SYMPTOM_AREAS의 키)
  deptCode: string | null
  deptName: string | null
  emergency: boolean
  featured?: boolean // true면 첫 화면 '어르신이 많이 찾는 증상'. 예전 서버엔 없음
}

export interface ApiErrorBody {
  status: number
  code: string // INVALID_REQUEST | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | INTERNAL_ERROR
  message: string
  path: string
  timestamp: string
}

// GET /api/devices/{id}/status (시연 장치 현황, 로그인 없이)
export interface DeviceStatus {
  deviceId: string
  mode: 'NORMAL' | 'DEMO'
  hospitalId: number
  hospitalName: string
  lastSeenAt: string | null
  online: boolean // 마지막 보고 3분 이내
}
