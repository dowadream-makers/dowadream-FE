import { useState } from 'react'
import { errorMessage } from '../api/client'

/**
 * 버튼 하나를 누르는 동안의 상태(busy)와 오류 문장.
 * after는 성공했을 때만 부른다. onError는 로그인 만료 처리처럼 오류 문장 말고 더 할 일이 있을 때만 넘긴다.
 */
export function useAction(onError?: (e: unknown) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      after?.()
    } catch (e) {
      onError?.(e)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, setError }
}
