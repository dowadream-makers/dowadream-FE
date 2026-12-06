import { useQuery } from '@tanstack/react-query'
import { getJson } from './client'
import type { DeviceStatus } from './types'

/** 홈 화면 실시간 카드에 쓰는 시연 장치 (백엔드 V8__device_live_report.sql) */
export const DEMO_DEVICE_ID = 'demo-1'
export const LIVE_REFRESH_MS = 5_000 // 장치는 시연 때 10초마다 보고 → 5초마다 확인

export function useDeviceStatus(id: string) {
  return useQuery({
    queryKey: ['device-status', id],
    queryFn: () => getJson<DeviceStatus>(`/api/devices/${id}/status`),
    refetchInterval: LIVE_REFRESH_MS,
    retry: false,
  })
}
