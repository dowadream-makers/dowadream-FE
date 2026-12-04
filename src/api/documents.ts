import { useQuery } from '@tanstack/react-query'
import { ApiError, BASE_URL, getJson } from './client'
import type { ApiErrorBody } from './types'

export type DocumentExplain = {
  summary: string
  points: string[]
  /** AI 글에 있는데 원문에서 못 찾은 숫자 */
  unverifiedNumbers: string[]
  model: string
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

/** 읽은 글자만 보냄 (사진은 보내지 않음). 서버는 저장하지 않음. 로그인한 회원만 */
export async function explainDocument(text: string, token: string): Promise<DocumentExplain> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}/api/documents/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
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
