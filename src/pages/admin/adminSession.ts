import { useQuery } from '@tanstack/react-query'
import { fetchAdminMe } from '../../api/admin'
import { ApiError } from '../../api/client'

export type OnError = (e: unknown) => void
export type TabProps = { token: string; onError: OnError }

/** 불러오기가 실패하면 onError(로그인 만료 확인)에도 알리고, 오류는 그대로 넘긴다 */
export async function reporting<T>(loading: Promise<T>, onError: OnError): Promise<T> {
  try {
    return await loading
  } catch (e) {
    onError(e)
    throw e
  }
}

/** 로그인한 운영자가 누구인지. 토큰이 만료(12시간)되거나 계정이 지워지면 로그인 화면으로 */
export function useAdminSession(token: string, logout: () => void) {
  const onError: OnError = (e) => {
    if (e instanceof ApiError && e.status === 401) logout()
  }
  const me = useQuery({
    queryKey: ['admin', 'me', token],
    queryFn: () => reporting(fetchAdminMe(token), onError),
  })
  return { me, onError, isSuper: me.data ? me.data.hospitalId === null : false }
}
