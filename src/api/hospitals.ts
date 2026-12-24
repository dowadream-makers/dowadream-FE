import { useQuery } from '@tanstack/react-query'
import type { Coords } from '../lib/location'
import { getJson } from './client'
import type { Hospital } from './types'

const REFRESH_MS = 30_000 // 대기 정보는 30초마다 새로 받음

export interface HospitalFilter {
  dept?: string
  q?: string
  ids?: number[]
}

export function useHospitals(filter: HospitalFilter, coords: Coords, enabled = true) {
  return useQuery({
    queryKey: ['hospitals', filter, coords.lat, coords.lng],
    queryFn: () =>
      getJson<Hospital[]>('/api/hospitals', {
        dept: filter.dept,
        q: filter.q,
        ids: filter.ids?.join(','),
        lat: coords.lat,
        lng: coords.lng,
      }),
    refetchInterval: REFRESH_MS,
    enabled,
    // 이름을 한 글자씩 넣거나 내 위치를 찾는 동안 목록이 사라졌다 나타나지 않게. 진료과·관심 병원이 바뀌면 새로 불러옴
    placeholderData: (prev, prevQuery) => {
      const before = prevQuery?.queryKey[1] as HospitalFilter | undefined
      return before && before.dept === filter.dept && !before.ids === !filter.ids ? prev : undefined
    },
  })
}

/** 공공데이터를 마지막으로 받은 시각 (서비스 안내) */
export function useHospitalDataDates() {
  return useQuery({
    queryKey: ['hospital-updated-at'],
    queryFn: () => getJson<{ basis: string | null; hours: string | null }>('/api/hospitals/updated-at'),
    retry: false,
  })
}

export function useHospital(id: string, coords: Coords, refetchMs = REFRESH_MS, enabled = true, dept?: string) {
  return useQuery({
    queryKey: ['hospital', id, dept, coords.lat, coords.lng],
    queryFn: () => getJson<Hospital>(`/api/hospitals/${id}`, { dept, lat: coords.lat, lng: coords.lng }),
    refetchInterval: refetchMs,
    enabled,
  })
}
