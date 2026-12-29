import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../../api/client'
import { explainDocument, useDocumentAi, type DocumentExplain } from '../../api/documents'
import Icon from '../../components/Icon'
import { analyze, dDay, formatDate, type Segment } from '../../lib/easyDoc'
import { useLogin } from '../../lib/storage'
import { DrugChecks, DrugTogetherNote, DrugWarnings } from './DrugNotes'
import Waiting from './Waiting'
import { warningSpeech } from './drugText'
import { useSpeech } from './useSpeech'

/** 어려운 말 뒤에 (쉬운 뜻)을 붙여 보여 줌 */
function Glossed({ segs }: { segs: Segment[] }) {
  return (
    <>
      {segs.map((g, i) =>
        g.meaning ? (
          <span key={i}>
            <mark className="doc-term">{g.text}</mark>
            <span className="doc-mean">({g.meaning})</span>
          </span>
        ) : (
          <span key={i}>{g.text}</span>
        ),
      )}
    </>
  )
}

export default function ResultView({
  text,
  lowConfidence,
  initialAi,
  notice,
  onFix,
  onRestart,
}: {
  text: string
  lowConfidence: boolean
  initialAi?: DocumentExplain
  notice?: string
  onFix: (text: string) => void
  onRestart: () => void
}) {
  const [today] = useState(() => new Date())
  const doc = useMemo(() => analyze(text, today), [text, today])
  const speech = useSpeech()
  const [draft, setDraft] = useState(text)
  const [ai, setAi] = useState<{ state: 'idle' | 'loading' } | { state: 'done'; data: DocumentExplain } | { state: 'error'; message: string }>(
    initialAi ? { state: 'done', data: initialAi } : { state: 'idle' },
  )
  const aiStatus = useDocumentAi()
  const login = useLogin()
  const navigate = useNavigate()

  const askAi = async () => {
    setAi({ state: 'loading' })
    try {
      setAi({ state: 'done', data: await explainDocument(text.slice(0, 4000), login.info?.token ?? '') })
    } catch (e) {
      // 로그인이 만료됐으면 다시 로그인하게
      if (e instanceof ApiError && e.status === 401) {
        login.logout()
        navigate('/login', { state: { from: '/document' } })
        return
      }
      setAi({ state: 'error', message: errorMessage(e) })
    }
  }

  // 로그인한 회원이고 서버 AI가 켜져 있으면 들어오자마자 핵심 요약을 만듦
  const started = useRef(false)
  useEffect(() => {
    if (aiStatus.data?.available && !started.current && !initialAi) {
      started.current = true
      void askAi()
    }
  })

  // 서버가 문서 종류에 맞춰 골라 준 '꼭 먼저 알 것'은 크게, 나머지는 아래에 (12/18 자문: 중요한 것부터)
  const points = ai.state === 'done' ? ai.data.points : []
  const firstCount = (ai.state === 'done' && ai.data.firstCount) || 0
  const first = points.slice(0, firstCount)
  const rest = points.slice(firstCount)
  const kindName = (ai.state === 'done' && ai.data.kindName) || doc.kind?.name

  const speakText =
    ai.state === 'done' ? [ai.data.summary, ...warningSpeech(ai.data.interactions), ...ai.data.points].join('\n') : [doc.kind ? `${doc.kind.name} 같아요.` : '', doc.plain].join('\n')

  return (
    <>
      <div className="content">
        {notice && (
          <div className="tip doc-warn" style={{ marginBottom: 12 }}>
            <Icon name="s-warn" size={22} style={{ flex: 'none' }} />
            <span>{notice}</span>
          </div>
        )}
        {lowConfidence && (
          <div className="tip doc-warn" style={{ marginBottom: 12 }}>
            <Icon name="s-warn" size={22} style={{ flex: 'none' }} />
            <span>글자가 흐리게 찍혀 틀리게 읽었을 수 있어요. 밝은 곳에서 다시 찍으면 더 정확해요.</span>
          </div>
        )}

        <div className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span className="sec-h" style={{ margin: 0 }}>핵심 요약</span>
            {kindName && <span className="pill pill-blush">{kindName}</span>}
            {ai.state === 'done' && (
              <span className="pill" style={{ background: 'var(--amber-soft)', color: 'var(--amber-ink)' }}>
                AI 요약 · 참고용
              </span>
            )}
          </div>
          {ai.state === 'loading' && <Waiting message="AI가 핵심만 추리고 있어요" hint="보통 10~20초 걸려요. 다른 분이 쓰고 있으면 조금 더 걸려요." />}
          {ai.state === 'done' && (
            <>
              <p style={{ fontSize: 20, fontWeight: 900, marginTop: 10, lineHeight: 1.45 }}>{ai.data.summary}</p>
              <DrugWarnings found={ai.data.interactions} />
              {first.length > 0 && (
                <>
                  <h3 className="doc-first-h">먼저 보세요</h3>
                  <ul className="doc-first">
                    {first.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </>
              )}
              {rest.length > 0 && (
                <>
                  {first.length > 0 && <h3 className="doc-rest-h">더 알아 두세요</h3>}
                  <ul className="doc-list">
                    {rest.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </>
              )}
              {ai.data.unverifiedNumbers.length > 0 && (
                <p className="form-err">원문에서 찾지 못한 숫자가 있어요({ai.data.unverifiedNumbers.join(', ')}). 원래 문서와 꼭 비교해 보세요.</p>
              )}
              <DrugChecks drugs={ai.data.drugs ?? []} unverified={ai.data.unverifiedDrugs ?? []} />
              <DrugTogetherNote found={ai.data.interactions} />
              <p className="note" style={{ marginTop: 8 }}>AI가 틀릴 수 있어요. 날짜·돈·약은 원래 문서로 다시 확인하세요.</p>
            </>
          )}
          {(ai.state === 'idle' || ai.state === 'error') && (
            <>
              {/* AI를 못 쓸 때: 규칙으로 고른 할 일 3개까지만 짧게 */}
              {doc.kind && <p style={{ fontSize: 19, fontWeight: 800, marginTop: 10 }}>{doc.kind.hint}</p>}
              {doc.todos.length > 0 ? (
                <ul className="doc-list">
                  {doc.todos.slice(0, 3).map((t, i) => (
                    <li key={i}>{t.map((g) => g.text).join('')}</li>
                  ))}
                </ul>
              ) : (
                !doc.kind && <p style={{ fontSize: 18, fontWeight: 700, marginTop: 10 }}>아래 "자세히 보기"에 쉽게 풀어 두었어요.</p>
              )}
              {ai.state === 'error' && (
                <>
                  <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--red-ink)', marginTop: 10 }}>AI 요약을 못 했어요: {ai.message}</p>
                  <button className="btn btn-line btn-sm" style={{ marginTop: 8 }} onClick={askAi}>
                    AI 요약 다시 하기
                  </button>
                </>
              )}
            </>
          )}
          {speech.supported && ai.state !== 'loading' && (
            <button className="btn btn-teal" style={{ marginTop: 14 }} onClick={() => speech.toggle(speakText)}>
              <Icon name="speaker" size={28} />
              {speech.speaking ? '그만 듣기' : '소리로 듣기'}
            </button>
          )}
          {aiStatus.data?.available && ai.state !== 'loading' && (
            <p className="note" style={{ marginTop: 8 }}>사진과 글자는 도와드림 서버의 AI가 요약에만 쓰고 저장하지 않아요.</p>
          )}
        </div>

        {doc.risky && (
          <div className="tip doc-danger" style={{ marginTop: 12 }}>
            <Icon name="s-warn" size={22} style={{ flex: 'none' }} />
            <span>돈을 보내라거나 번호를 알려 달라는 내용이 있어요. 보내기 전에 가족이나 보낸 곳에 전화로 꼭 확인하세요.</span>
          </div>
        )}
        {(doc.dates.length > 0 || doc.money.length > 0 || doc.phones.length > 0) && (
          <>
            <div className="sec-h">꼭 확인할 것</div>
            <div className="card" style={{ padding: '4px 18px' }}>
              {doc.dates.map((d, i) => (
                <div className="info-row doc-row" key={`d${i}`}>
                  <Icon name="s-wait" size={24} style={{ flex: 'none', color: 'var(--pink)' }} />
                  <div>
                    <b>
                      {formatDate(d.date)}
                      {d.end && ` ~ ${formatDate(d.end)}`}
                    </b>
                    <span className="badge b-mid" style={{ marginLeft: 6 }}>
                      {d.end ? `마감 ${dDay(d.end, today)}` : dDay(d.date, today)}
                    </span>
                    <p className="doc-src">{d.line}</p>
                  </div>
                </div>
              ))}
              {doc.money.map((m, i) => (
                <div className="info-row doc-row" key={`m${i}`}>
                  <Icon name="card-id" size={24} style={{ flex: 'none', color: 'var(--teal)' }} />
                  <div>
                    <b>{m.value}</b>
                    <p className="doc-src">{m.line}</p>
                  </div>
                </div>
              ))}
              {doc.phones.map((p, i) => (
                <div className="info-row doc-row" key={`p${i}`}>
                  <Icon name="phone" size={24} style={{ flex: 'none', color: 'var(--teal)' }} />
                  <div style={{ flex: 1 }}>
                    <b>{p.value}</b>
                    <p className="doc-src">{p.line}</p>
                  </div>
                  <a className="btn btn-teal btn-sm doc-call" href={`tel:${p.value.replace(/-/g, '')}`}>
                    전화
                  </a>
                </div>
              ))}
            </div>
          </>
        )}

        <details className="card doc-fix" style={{ marginTop: 14 }}>
          <summary>자세히 보기 (해야 할 일 · 쉽게 풀어 쓴 글)</summary>
          {doc.todos.length > 0 && (
            <>
              <div className="sec-h">해야 할 일</div>
              <ol className="doc-list">
                {doc.todos.map((t, i) => (
                  <li key={i}>
                    <Glossed segs={t} />
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className="sec-h">쉽게 풀어 쓴 글</div>
          <div className="doc-text">
            {doc.sentences.map((s, i) => (
              <p key={i}>
                <Glossed segs={s} />
              </p>
            ))}
          </div>
        </details>

        <details className="card doc-fix" style={{ marginTop: 14 }}>
          <summary>읽은 글자 보기 · 고치기</summary>
          <p className="note" style={{ margin: '8px 0' }}>틀리게 읽은 글자가 있으면 고친 뒤 다시 풀어 보세요.</p>
          <div className="field area">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={8} aria-label="읽은 글자" />
          </div>
          <button className="btn btn-line btn-sm" style={{ marginTop: 10 }} onClick={() => onFix(draft)} disabled={draft === text || !draft.trim()}>
            고친 글자로 다시 풀기
          </button>
        </details>

        <p className="note" style={{ marginTop: 14 }}>
          기계가 글자를 읽어서 틀릴 수 있어요. 중요한 내용은 문서를 보낸 곳에 전화로 확인하세요.
        </p>
      </div>
      <div className="bottom-bar">
        <button className="btn btn-pink" onClick={onRestart}>
          <Icon name="camera" size={26} />
          다른 문서 보기
        </button>
      </div>
    </>
  )
}
