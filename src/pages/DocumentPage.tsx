import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { explainDocument, explainDocumentImageStream, useDocumentAi, type DocumentExplain, type DrugCheck, type DrugInteractions } from '../api/documents'
import Icon from '../components/Icon'
import { Sheet } from '../components/Overlay'
import { AppBar, FontButton, Screen } from '../components/Screen'
import { analyze, dDay, formatDate, type Segment } from '../lib/easyDoc'
import { isPdf, readDocument, toJpegBase64 } from '../lib/ocr'
import { useLogin } from '../lib/storage'

type Step =
  | { kind: 'start' }
  | { kind: 'reading'; message: string; ratio?: number; preview?: string; summary?: string }
  | { kind: 'result'; text: string; confidence: number; ai?: DocumentExplain; notice?: string }
  | { kind: 'error'; message: string; detail?: string }

/** 16 문서 쉽게 보기: 사진·PDF를 휴대폰 안에서 읽고 쉬운 말로 정리 */
export default function DocumentPage() {
  const login = useLogin()
  const { loggedIn } = login
  const navigate = useNavigate()
  const aiStatus = useDocumentAi()
  const [step, setStep] = useState<Step>({ kind: 'start' })
  const cameraRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLInputElement>(null)

  /** 사진은 맥미니 AI가 직접 읽음 (휴대폰 글자 인식보다 정확). 실패하면 휴대폰 안에서 읽기로 */
  const readWithAi = async (file: File): Promise<boolean> => {
    setStep({ kind: 'reading', message: 'AI가 사진을 살펴보고 있어요', preview: '' })
    try {
      const ai = await explainDocumentImageStream(await toJpegBase64(file), login.info?.token ?? '', (readText, summarizing, summary) =>
        setStep({
          kind: 'reading',
          message: summarizing ? '다 읽었어요. 핵심만 추리고 있어요' : readText ? 'AI가 사진 속 글자를 읽고 있어요' : 'AI가 사진을 살펴보고 있어요',
          preview: readText,
          summary,
        }),
      )
      setStep({ kind: 'result', text: ai.text ?? '', confidence: 100, ai })
      return true
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        login.logout()
        navigate('/login', { state: { from: '/document' } })
        return true
      }
      // 사진에 글자가 없으면 휴대폰으로 다시 읽어도 같으므로 바로 알려 줌
      if (e instanceof ApiError && e.status === 422) {
        setStep({ kind: 'error', message: '사진에서 글자를 찾지 못했어요. 문서가 화면에 가득 차게, 밝은 곳에서 다시 찍어 주세요.' })
        return true
      }
      console.warn('AI 사진 읽기 실패, 휴대폰에서 읽기로', e)
      return false
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (aiStatus.data?.available && !isPdf(file) && (await readWithAi(file))) return
    const aiFailed = aiStatus.data?.available && !isPdf(file)
    setStep({ kind: 'reading', message: '준비하고 있어요' })
    try {
      const r = await readDocument(file, (message, ratio) => setStep({ kind: 'reading', message, ratio }))
      if (r.text.replace(/\s/g, '').length < 5) {
        setStep({ kind: 'error', message: '글자를 찾지 못했어요. 문서가 화면에 가득 차게, 밝은 곳에서 다시 찍어 주세요.' })
      } else {
        setStep({
          kind: 'result',
          text: r.text,
          confidence: r.confidence,
          notice: aiFailed ? 'AI가 사진을 읽지 못해 휴대폰에서 읽었어요. 틀린 글자가 있을 수 있어요.' : undefined,
        })
      }
    } catch (e) {
      console.error('문서 읽기 실패', e)
      setStep({
        kind: 'error',
        message: '문서를 읽지 못했어요. 인터넷이 연결된 곳에서 다시 해 주세요. (처음 한 번은 글자 읽는 도구를 받아요)',
        // 원인을 찾을 수 있게 오류 내용을 작게 보여 줌 (화면을 찍어 보내 주시면 됨)
        detail: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      })
    }
  }

  const fileInputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={pickRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  )
  const restart = () => {
    if (cameraRef.current) cameraRef.current.value = ''
    if (pickRef.current) pickRef.current.value = ''
    setStep({ kind: 'start' })
  }

  return (
    <Screen>
      <AppBar title="문서 쉽게 보기" back right={<FontButton />} />
      {fileInputs}
      {step.kind === 'start' && <StartView aiOn={!!aiStatus.data?.available} onCamera={() => cameraRef.current?.click()} onPick={() => pickRef.current?.click()} />}
      {/* 화면은 누구에게나 보이고(시연), 쓰려면 로그인. 맥미니 서버 하나로 AI를 돌려서 사용량을 회원 단위로 막음 */}
      {!loggedIn && <LoginNeeded />}
      {step.kind === 'reading' && (
        <div className="content">
          <div className="card" style={{ textAlign: 'center', padding: '30px 18px' }}>
            <Waiting
              message={step.message}
              ratio={step.ratio}
              hint={
                step.preview !== undefined
                  ? '보통 10~30초 걸려요. 글이 많은 문서일수록 더 걸려요. 화면을 끄지 말고 기다려 주세요.'
                  : '보통 10~30초 걸려요. 화면을 끄지 말고 기다려 주세요.'
              }
            />
            {/* 요약이 만들어지기 시작하면 읽은 글자 대신 요약을 먼저 보여 줌 (다 끝나기 전에 핵심을 읽을 수 있게) */}
            {step.summary ? (
              <div className="doc-live" aria-live="off">
                <p className="doc-live-h">AI 핵심 요약 (만드는 중)</p>
                <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'keep-all' }}>{step.summary}</p>
              </div>
            ) : step.preview && (
              <div className="doc-live" aria-live="off">
                <p className="doc-live-h">AI가 읽은 글자</p>
                <pre>{step.preview.split('\n').slice(-8).join('\n')}</pre>
              </div>
            )}
          </div>
        </div>
      )}
      {step.kind === 'error' && (
        <div className="content">
          <div className="card" style={{ textAlign: 'center', padding: '26px 18px' }}>
            <Icon name="s-warn" size={44} style={{ color: 'var(--amber)' }} />
            <p style={{ fontSize: 19, fontWeight: 800, marginTop: 10, lineHeight: 1.5 }}>{step.message}</p>
            {step.detail && <p style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 10, wordBreak: 'break-all' }}>오류 내용: {step.detail}</p>}
          </div>
          <button className="btn btn-pink" style={{ marginTop: 16 }} onClick={restart}>
            다시 하기
          </button>
        </div>
      )}
      {step.kind === 'result' && (
        <ResultView
          key={step.text}
          text={step.text}
          lowConfidence={step.confidence < 60}
          initialAi={step.ai}
          notice={step.notice}
          onFix={(text) => setStep({ kind: 'result', text, confidence: 100 })}
          onRestart={restart}
        />
      )}
    </Screen>
  )
}

function StartView({ aiOn, onCamera, onPick }: { aiOn: boolean; onCamera: () => void; onPick: () => void }) {
  return (
    <div className="content">
      <div className="card" style={{ textAlign: 'center', padding: '26px 18px' }}>
        <Icon name="doc-ill" size={96} />
        <h2 style={{ fontSize: 25, fontWeight: 900, marginTop: 8, lineHeight: 1.35 }}>
          어려운 안내문을
          <br />
          쉽게 풀어 드려요
        </h2>
        <p className="note" style={{ marginTop: 8 }}>
          약 봉투, 병원·관공서 안내문, 고지서를
          <br />
          화면에 가득 차게 찍어 주세요.
        </p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
        <button className="btn btn-pink btn-main" style={{ minHeight: 72, fontSize: 21 }} onClick={onCamera}>
          <Icon name="camera" size={30} />
          카메라로 찍기
          <Icon name="next" className="chev" />
        </button>
        <button className="btn btn-teal btn-main" style={{ minHeight: 72, fontSize: 21 }} onClick={onPick}>
          <Icon name="gallery" size={30} />
          사진·PDF 고르기
          <Icon name="next" className="chev" />
        </button>
      </div>
      <div className="tip" style={{ marginTop: 16 }}>
        <Icon name="shield" size={22} style={{ flex: 'none' }} />
        <span>{aiOn ? '사진은 도와드림 서버의 AI가 읽고 바로 지워요. 어디에도 저장하지 않아요.' : '사진과 파일은 서버로 보내지 않아요. 휴대폰 안에서 읽어요.'}</span>
      </div>
    </div>
  )
}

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

function useSpeech() {
  const [speaking, setSpeaking] = useState(false)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  useEffect(() => () => void (supported && window.speechSynthesis.cancel()), [supported])
  const toggle = (text: string) => {
    if (!supported) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ko-KR'
    u.rate = 0.9
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('ko'))
    if (voice) u.voice = voice
    u.onend = u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
    setSpeaking(true)
  }
  return { supported, speaking, toggle }
}

function ResultView({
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

/** 기다리는 동안: 돌아가는 표시 + 지난 시간(멈춘 게 아니라는 것을 보여 줌) + 진행 막대(알 때만) */
function Waiting({ message, ratio, hint }: { message: string; ratio?: number; hint: string }) {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '8px 0' }}>
      <div className="doc-spin" aria-hidden />
      <p style={{ fontSize: 20, fontWeight: 900, marginTop: 12 }}>{message}</p>
      <p style={{ fontSize: 17, fontWeight: 700, color: 'var(--teal-ink)', marginTop: 4 }}>
        {ratio !== undefined ? `${Math.round(ratio * 100)}% · ` : ''}
        {sec}초 지났어요
      </p>
      <div className="doc-bar" role="progressbar" aria-valuenow={ratio !== undefined ? Math.round(ratio * 100) : undefined} aria-valuemin={0} aria-valuemax={100}>
        <i className={ratio === undefined ? 'doc-bar-run' : undefined} style={ratio !== undefined ? { width: `${Math.round(ratio * 100)}%` } : undefined} />
      </div>
      <p className="note" style={{ marginTop: 10 }}>{hint}</p>
    </div>
  )
}

/** 로그인 전에 들어오면: 이유를 먼저 알려 주고 14 로그인 화면으로 (관심 병원 별과 같은 방식) */
function LoginNeeded() {
  const navigate = useNavigate()
  const goHome = () => navigate('/', { replace: true })
  return (
    <Sheet title="문서 쉽게 보기" onClose={goHome}>
      <p style={{ fontSize: 18, fontWeight: 700, margin: '8px 0 18px', lineHeight: 1.5 }}>
        문서 쉽게 보기는
        <br />
        로그인한 뒤에 쓸 수 있어요.
      </p>
      <button className="btn btn-pink" onClick={() => navigate('/login', { state: { from: '/document' } })}>
        로그인하기
      </button>
      <button className="btn btn-ghost" onClick={goHome}>
        홈으로
      </button>
    </Sheet>
  )
}

const DRUG_TEXT: Record<DrugCheck['status'], { badge: string; cls: string; say: (d: DrugCheck) => string }> = {
  CONFIRMED: { badge: '확인됨', cls: 'b-free', say: () => '식약처에 등록된 약이에요.' },
  SIMILAR: {
    badge: '확인 필요',
    cls: 'b-mid',
    say: (d) => `같은 이름의 약이 없어요. 글자가 잘못 읽혔을 수 있어요. 혹시 ${d.suggestions.join(', ')}인가요?`,
  },
  NOT_FOUND: { badge: '확인 필요', cls: 'b-mid', say: () => '식약처 의약품 목록에서 찾지 못했어요. 약 봉투나 약국에 확인하세요.' },
  CANCELLED: { badge: '주의', cls: 'b-full', say: () => '허가가 취소된 약 이름이에요. 약국에 꼭 확인하세요.' },
}

const WARN_TEXT = { TABOO: '함께 먹으면 안 되는 약으로 등록돼 있어요.', DUPLICATE: '비슷한 효과의 약이 겹쳐요.' }

/** 소리로 들을 때도 약 주의를 요약 다음에 먼저 읽음 */
const warningSpeech = (found?: DrugInteractions | null) =>
  found?.warnings.length
    ? ['약을 드시기 전에 약사에게 물어보세요.', ...found.warnings.map((w) => `${w.drugs.join(', ')}. ${WARN_TEXT[w.kind]}`)]
    : []

/** 문서에 적힌 약끼리 함께 먹으면 안 되거나 겹치는 짝 (식약처 자료, 서버 규칙이 판정). 있으면 요약 바로 아래에 */
function DrugWarnings({ found }: { found?: DrugInteractions | null }) {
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
function DrugTogetherNote({ found }: { found?: DrugInteractions | null }) {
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
function DrugChecks({ drugs, unverified }: { drugs: DrugCheck[]; unverified: string[] }) {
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
