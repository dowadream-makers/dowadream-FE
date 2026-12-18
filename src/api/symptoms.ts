import { useQuery } from '@tanstack/react-query'
import { getJson } from './client'
import type { Symptom } from './types'

/** 예전 서버(featured 없음)에서 첫 화면 칩을 고르던 분류 이름 */
const OLD_FEATURED_CATEGORY = '자주 찾는 증상'

/**
 * 첫 화면 부위 칸. 순서 = 어르신이 많이 찾는 순(12/17).
 * 근거: 심평원 65세 이상 다빈도(2015~2025.7, 2025.10 국회 발표) 고혈압·무릎관절증·등통증·당뇨·치주질환·척추병증·급성기관지염·전립선비대·어깨병변,
 *   2025 다빈도 상병 통계 노년 입원 1위 백내장·장염·폐렴·치매. 증상이 없는 고혈압·당뇨는 칸이 없음.
 * name은 서버 symptom_rule.category와 똑같아야 한다(V13__symptom_areas.sql). label은 칸에 보일 짧은 이름.
 */
export const SYMPTOM_AREAS: { name: string; label: string; emoji: string }[] = [
  { name: '뼈·관절·근육', label: '뼈·관절', emoji: '🦴' },
  { name: '이·잇몸', label: '이·잇몸', emoji: '🦷' },
  { name: '감기·호흡기', label: '감기·호흡기', emoji: '🤧' },
  { name: '눈', label: '눈', emoji: '👁️' },
  { name: '비뇨기', label: '소변', emoji: '🚻' },
  { name: '배·소화', label: '배·소화', emoji: '🤢' },
  { name: '머리·신경', label: '머리·신경', emoji: '🧠' },
  { name: '가슴·심장', label: '가슴·심장', emoji: '❤️' },
  { name: '코·귀·목', label: '코·귀·목', emoji: '👂' },
  { name: '마음·잠', label: '마음·잠', emoji: '😴' },
  { name: '피부', label: '피부', emoji: '🩹' },
  { name: '전신·기타', label: '몸 전체', emoji: '🌡️' },
  { name: '항문·직장', label: '항문', emoji: '🚽' },
  { name: '여성 건강', label: '여성 건강', emoji: '👩' },
]

export const isFeatured = (s: Symptom) => s.featured ?? s.category === OLD_FEATURED_CATEGORY

export function useSymptoms() {
  return useQuery({
    queryKey: ['symptoms'],
    queryFn: () => getJson<Symptom[]>('/api/symptoms'),
    staleTime: Infinity, // 거의 바뀌지 않음
  })
}
