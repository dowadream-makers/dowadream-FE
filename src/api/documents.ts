import { useQuery } from '@tanstack/react-query'
import { ApiError, BASE_URL, getJson } from './client'
import type { ApiErrorBody } from './types'

export type DocumentExplain = {
  summary: string
  points: string[]
  /** AI 글에 있는데 원문에서 못 찾은 숫자 */
  unverifiedNumbers: string[]
  model: string
  /** 사진으로 보냈을 때만: AI가 사진에서 옮겨 적은 글자 */
  text?: string | null
  /** 문서 속 약 이름을 식약처 허가 목록과 맞춘 결과. 서버가 목록을 아직 못 받았거나 옛 서버면 없음 */
  drugs?: DrugCheck[]
  /** AI 글에는 있는데 원문에서 못 찾은 약 이름 */
  unverifiedDrugs?: string[]
  /** 서버가 낱말로 가린 문서 종류 이름 (예: 약 안내). 모르거나 옛 서버면 없음 */
  kindName?: string | null
  /** points 앞에서부터 몇 개가 '먼저 보세요'인지. 없거나 0이면 나누지 않음 */
  firstCount?: number
  /** 문서에 적힌 약끼리 식약처 DUR 자료와 맞춰 본 결과. 약이 두 가지가 안 되거나 옛 서버면 없음 */
  interactions?: DrugInteractions | null
}

export type DrugInteractions = {
  /** false면 자료가 없어 확인하지 못함 */
  checked: boolean
  /** TABOO 함께 먹으면 안 되는 약(병용금기), DUPLICATE 비슷한 효과의 약이 겹침 */
  warnings: { kind: 'TABOO' | 'DUPLICATE'; drugs: string[]; reason: string | null }[]
  /** 이름이 확실하지 않거나 바르는 약이라 맞춰 보지 못한 약 */
  unchecked: string[]
}

export type DrugCheck = {
  name: string
  /** CONFIRMED 목록에 있음, CANCELLED 허가 취소, SIMILAR 비슷한 이름만 있음, NOT_FOUND 목록에 없음 */
  status: 'CONFIRMED' | 'CANCELLED' | 'SIMILAR' | 'NOT_FOUND'
  suggestions: string[]
}

/** 서버에 로컬 AI가 켜져 있을 때만 'AI로 더 쉽게' 버튼을 보여 줌 */
export function useDocumentAi() {
  return useQuery({
    queryKey: ['document-ai'],
    queryFn: () => getJson<{ available: boolean }>('/api/documents/ai-status'),
    staleTime: 5 * 60_000,
    retry: false,
  })
}

/** 읽은 글자를 보내 풀어 쓰기. 서버는 저장하지 않음. 로그인한 회원만 */
export function explainDocument(text: string, token: string): Promise<DocumentExplain> {
  return post('/api/documents/explain', { text }, token)
}

/** 사진을 보내 AI가 직접 읽고 풀어 쓰기. 서버는 사진을 저장하지 않고 메모리에서만 쓰고 버림 */
export function explainDocumentImage(imageBase64: string, token: string): Promise<DocumentExplain> {
  return post('/api/documents/explain-image', { image: imageBase64 }, token)
}

/**
 * 사진 풀이를 나오는 대로 받기. onProgress로 AI가 지금까지 옮겨 적은 글자, 단계(읽는 중/요약 중), 만들어지는 중인 요약을 넘김.
 * 서버는 두 단계라 읽기 JSON({"text":..}) 다음에 풀이 JSON({"summary":..})이 이어서 옴.
 * 서버가 아직 이 주소를 모르면(배포 전) 한 번에 받는 방식으로.
 */
export async function explainDocumentImageStream(
  imageBase64: string,
  token: string,
  onProgress: (readText: string, summarizing: boolean, summary: string) => void,
): Promise<DocumentExplain> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}/api/documents/explain-image/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ image: imageBase64 }),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (res.status === 404 || res.status === 405) return explainDocumentImage(imageBase64, token)
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null
    throw new ApiError(res.status, body?.code ?? 'UNKNOWN', body?.message?.replace(/^\w+: /, '') ?? 'AI가 풀어 쓰지 못했어요.')
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf = ''
  let answer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += value
    let cut
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, cut).replace(/^data: ?/, '')
      buf = buf.slice(cut + 2)
      if (!line.trim()) continue
      const ev = JSON.parse(line) as { delta?: string; result?: DocumentExplain; error?: { status: number; message: string } }
      if (ev.result) return ev.result
      if (ev.error) throw new ApiError(ev.error.status, 'STREAM', ev.error.message)
      if (ev.delta) {
        answer += ev.delta
        onProgress(partialField(answer, 'text'), answer.includes('"summary"'), partialField(answer, 'summary'))
      }
    }
  }
  throw new ApiError(0, 'NETWORK', '연결이 끊겼어요. 다시 해 주세요.')
}

/** 아직 다 오지 않은 JSON에서 한 값만 꺼냄 (예: {"text":"어르신 건강\n반드시 → 어르신 건강⏎반드시) */
function partialField(answer: string, key: 'text' | 'summary'): string {
  const m = answer.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)`))
  if (!m) return ''
  try {
    return JSON.parse(`"${m[1].replace(/\\$/, '')}"`) as string
  } catch {
    return m[1].replace(/\\n/g, '\n')
  }
}

async function post(path: string, body: unknown, token: string): Promise<DocumentExplain> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null
    throw new ApiError(res.status, body?.code ?? 'UNKNOWN', body?.message?.replace(/^\w+: /, '') ?? 'AI가 풀어 쓰지 못했어요.')
  }
  return res.json() as Promise<DocumentExplain>
}
