import { useCallback, useSyncExternalStore } from 'react'

// 브라우저에만 저장하는 값 (서버로 보내지 않음). 백엔드 docs/fe-integration.md 4장
export const KEYS = {
  favorites: 'dowadream.favorites',
  largeText: 'dowadream.largeText',
  region: 'dowadream.region',
  /** 최근 고른 증상 이름. 건강 정보라 이 휴대폰에만 두고 서버로 보내지 않음 */
  recentSymptoms: 'dowadream.recentSymptoms',
  login: 'dowadream.login',
  adminToken: 'dowadream.adminToken',
  /** 처음 이용 안내에 동의한 약관 버전 (lib/terms.ts TERMS_VERSION) */
  termsAgreed: 'dowadream.termsAgreed',
} as const

const listeners = new Set<() => void>()

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // 개인 정보 보호 모드 등에서는 저장하지 못해도 화면은 동작하게 둔다
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** localStorage 값 하나를 상태처럼 쓰는 훅. 같은 키를 쓰는 화면들이 함께 바뀐다 */
export function useStored(key: string): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(subscribe, () => read(key))
  const set = useCallback((v: string | null) => write(key, v), [key])
  return [value, set]
}

/** 저장된 목록 읽기. 값이 깨졌거나 종류가 다르면 화면을 멈추지 않고 그 값만 버린다 */
export function parseList<T>(raw: string | null, isItem: (v: unknown) => v is T): T[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value.filter(isItem) : []
  } catch {
    return []
  }
}

const isNumber = (v: unknown): v is number => typeof v === 'number'
const isString = (v: unknown): v is string => typeof v === 'string'

export function useFavorites() {
  const [raw, set] = useStored(KEYS.favorites)
  const ids = parseList(raw, isNumber)
  const toggle = (id: number) => set(JSON.stringify(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  return { ids, has: (id: number) => ids.includes(id), toggle }
}

const RECENT_MAX = 3

export function useRecentSymptoms() {
  const [raw, set] = useStored(KEYS.recentSymptoms)
  const names = parseList(raw, isString)
  const add = (name: string) => set(JSON.stringify([name, ...names.filter((n) => n !== name)].slice(0, RECENT_MAX)))
  return { names, add, clear: () => set(null) }
}

export type LoginProvider = 'google' | 'kakao' | 'naver'
/** local = 아이디·비밀번호 */
export type LoginInfo = { token: string; nickname: string; provider: LoginProvider | 'local' }

/** 로그인 상태. 서버가 준 회원 토큰(30일)과 별명만 브라우저에 둔다 */
export function useLogin() {
  const [raw, set] = useStored(KEYS.login)
  let info: LoginInfo | null = null
  try {
    info = raw ? (JSON.parse(raw) as LoginInfo) : null
  } catch {
    info = null
  }
  return {
    loggedIn: info !== null,
    info,
    login: (next: LoginInfo) => set(JSON.stringify(next)),
    logout: () => set(null),
  }
}

export const REGIONS = ['서울 노원구', '서울 도봉구', '서울 강북구', '서울 중랑구', '서울 성북구']
export const DEFAULT_REGION = REGIONS[0]

export function useRegion() {
  const [raw, set] = useStored(KEYS.region)
  // 예전에 직접 넣은 엉뚱한 글자는 기본 지역으로
  return [raw && REGIONS.includes(raw) ? raw : DEFAULT_REGION, set] as const
}
