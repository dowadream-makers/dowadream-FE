import type { DrugCheck, DrugInteractions } from '../../api/documents'
import { DRUG_TEXT, WARN_TEXT } from './drugText'

/** 문서에 적힌 약끼리 함께 먹으면 안 되거나 겹치는 짝 (식약처 자료, 서버 규칙이 판정). 있으면 요약 바로 아래에 */
export function DrugWarnings({ found }: { found?: DrugInteractions | null }) {
  if (!found || found.warnings.length === 0) return null
  return (
    <div className="drug-warn" role="note">
      <h3>약을 드시기 전에 약사에게 물어보세요</h3>
      <ul>
        {found.warnings.map((w) => (
          <li key={w.drugs.join()}>
            <b>{w.drugs.join(' + ')}</b>
            {WARN_TEXT[w.kind]}
            {w.reason && (
              <small>
                {w.kind === 'TABOO' ? '이유' : '종류'}: {w.reason}
              </small>
            )}
          </li>
        ))}
      </ul>
      <p>마음대로 끊지 마시고, 약국이나 병원에 이 문서를 보여 주세요.</p>
    </div>
  )
}

/** 짝을 못 찾았거나 확인하지 못했을 때. 안전하다고 말하지 않음 */
export function DrugTogetherNote({ found }: { found?: DrugInteractions | null }) {
  if (!found) return null
  return (
    <div style={{ marginTop: 14 }}>
      <p className="sec-h" style={{ margin: 0 }}>약끼리 확인</p>
      <p style={{ fontSize: 17, lineHeight: 1.5, marginTop: 6 }}>
        {!found.checked
          ? '함께 먹으면 안 되는 약이 있는지 확인하지 못했어요. 약사에게 물어보세요.'
          : found.warnings.length > 0
            ? '조심할 약이 있어요. 위의 빨간 칸을 봐 주세요.'
            : '이 문서에 적힌 약끼리는 등록된 주의 정보를 찾지 못했어요. 안전하다는 뜻은 아니니 약사에게 물어보세요.'}
      </p>
      {found.unchecked.length > 0 && (
        <p style={{ fontSize: 17, lineHeight: 1.5, marginTop: 6 }}>
          <b>{found.unchecked.join(', ')}</b>: 확인하지 못했어요.
        </p>
      )}
      <p className="note" style={{ marginTop: 6 }}>드시는 다른 약과는 맞춰 보지 않았어요. 출처: 식품의약품안전처</p>
    </div>
  )
}

/** 약 이름 확인: 서버가 식약처 허가 목록과 맞춰 본 결과 (AI가 아니라 서버 규칙이 판정) */
export function DrugChecks({ drugs, unverified }: { drugs: DrugCheck[]; unverified: string[] }) {
  if (drugs.length === 0 && unverified.length === 0) return null
  return (
    <div style={{ marginTop: 14 }}>
      {drugs.length > 0 && (
        <>
          <p className="sec-h" style={{ margin: 0 }}>약 이름 확인</p>
          <ul style={{ listStyle: 'none', marginTop: 8 }}>
            {drugs.map((d) => {
              const t = DRUG_TEXT[d.status]
              return (
                <li key={d.name} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 8 }}>
                  <span className={`badge ${t.cls}`} style={{ flex: 'none' }}>{t.badge}</span>
                  <span style={{ fontSize: 17, lineHeight: 1.5, wordBreak: 'keep-all' }}>
                    <b>{d.name}</b> {t.say(d)}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {unverified.length > 0 && (
        <p className="form-err">원래 문서에 없는 약 이름이 있어요({unverified.join(', ')}). AI가 잘못 쓴 것일 수 있어요.</p>
      )}
      {drugs.length > 0 && <p className="note" style={{ marginTop: 6 }}>약 목록 출처: 식품의약품안전처</p>}
    </div>
  )
}
