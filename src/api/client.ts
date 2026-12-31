import type { ApiErrorBody } from './types'

export const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

/** 서버가 보낸 오류 (백엔드 docs/api-conventions.md 5장) */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** 실패한 응답을 ApiError로. 형식 오류(400)는 서버가 "필드: 안내"로 보내므로 안내 문장만 남긴다 */
export async function toApiError(res: Response, fallback: string): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null
  return new ApiError(res.status, body?.code ?? 'UNKNOWN', body?.message?.replace(/^\w+: /, '') ?? fallback)
}

/** JSON 본문과 토큰(회원·운영자 모두)을 붙여 보내기. 응답은 확인하지 않고 그대로 돌려준다 */
export async function send(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  try {
    return await fetch(`${BASE_URL}${path}`, {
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
}

/** 보내고 JSON 받기. fallback은 서버가 이유를 알려 주지 않았을 때 보여 줄 문장 */
export async function request<T>(
  method: string,
  path: string,
  token: string | null,
  body?: unknown,
  fallback = '요청을 처리하지 못했어요.',
): Promise<T> {
  const res = await send(method, path, token, body)
  if (!res.ok) throw await toApiError(res, fallback)
  return (res.status === 204 ? undefined : await res.json()) as T
}

type Params = Record<string, string | number | undefined | null>

/** 로그인 없이 읽기 */
export async function getJson<T>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const qs = query.toString()
  const res = await fetch(`${BASE_URL}${path}${qs ? `?${qs}` : ''}`)
  if (!res.ok) throw await toApiError(res, '정보를 불러오지 못했어요.')
  return res.json() as Promise<T>
}

/** 화면에 보여 줄 오류 문장 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return '연결하지 못했어요. 인터넷이 켜져 있는지 확인하고 다시 시도해 주세요.'
}
