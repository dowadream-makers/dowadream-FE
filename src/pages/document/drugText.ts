import type { DrugCheck, DrugInteractions } from '../../api/documents'

export const DRUG_TEXT: Record<DrugCheck['status'], { badge: string; cls: string; say: (d: DrugCheck) => string }> = {
  CONFIRMED: { badge: '확인됨', cls: 'b-free', say: () => '식약처에 등록된 약이에요.' },
  SIMILAR: {
    badge: '확인 필요',
    cls: 'b-mid',
    say: (d) => `같은 이름의 약이 없어요. 글자가 잘못 읽혔을 수 있어요. 혹시 ${d.suggestions.join(', ')}인가요?`,
  },
  NOT_FOUND: { badge: '확인 필요', cls: 'b-mid', say: () => '식약처 의약품 목록에서 찾지 못했어요. 약 봉투나 약국에 확인하세요.' },
  CANCELLED: { badge: '주의', cls: 'b-full', say: () => '허가가 취소된 약 이름이에요. 약국에 꼭 확인하세요.' },
}

export const WARN_TEXT = { TABOO: '함께 먹으면 안 되는 약으로 등록돼 있어요.', DUPLICATE: '비슷한 효과의 약이 겹쳐요.' }

/** 소리로 들을 때도 약 주의를 요약 다음에 먼저 읽음 */
export const warningSpeech = (found?: DrugInteractions | null) =>
  found?.warnings.length
    ? ['약을 드시기 전에 약사에게 물어보세요.', ...found.warnings.map((w) => `${w.drugs.join(', ')}. ${WARN_TEXT[w.kind]}`)]
    : []
