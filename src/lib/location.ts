import { useCallback, useEffect, useState } from 'react'

export interface Coords {
  lat: number
  lng: number
}

/** 위치를 못 받으면 노원구청 좌표를 씁니다 */
export const DEFAULT_COORDS: Coords = { lat: 37.6543, lng: 127.0565 }

/** 위치를 받았는지: 받는 중, 받음, 못 받아 기본 좌표를 씀 */
export type LocationStatus = 'pending' | 'ok' | 'default'

/** 사용자 위치를 한 번 받습니다. 서버에는 거리 계산용으로만 보내고 저장하지 않습니다. */
export function useLocation(): Coords & { status: LocationStatus; retry: () => void } {
  const [coords, setCoords] = useState<Coords>(DEFAULT_COORDS)
  const [status, setStatus] = useState<LocationStatus>('geolocation' in navigator ? 'pending' : 'default')

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) })
        setStatus('ok')
      },
      () => setStatus('default'), // 거절·실패하면 기본 좌표 그대로
      // 휴대폰은 GPS를 써야 기지국 추정(수백 m~수 km 오차)보다 정확함
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 15_000 },
    )
  }, [])

  useEffect(request, [request])

  // 다시 찾기: 받는 동안엔 "기준 위치" 안내를 잠시 숨김
  const retry = () => {
    if (!('geolocation' in navigator)) return
    setStatus('pending')
    request()
  }

  return { ...coords, status, retry }
}

// 소수 4자리(약 10m)로 줄여 같은 위치에서 다시 요청하지 않게 함
const round = (n: number) => Math.round(n * 10_000) / 10_000

/** 요청 보낼 때 한 번만 위치를 물음. 거절하거나 늦으면 좌표 없이 보냄 */
export function currentCoords(): Promise<Coords | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000 }),
      () => resolve(null),
      { maximumAge: 300_000, timeout: 8_000 },
    )
  })
}
