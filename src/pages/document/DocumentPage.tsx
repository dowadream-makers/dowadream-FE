import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { explainDocumentImageStream, useDocumentAi, type DocumentExplain } from '../../api/documents'
import Icon from '../../components/Icon'
import { Sheet } from '../../components/Overlay'
import { AppBar, FontButton, Screen } from '../../components/Screen'
import { isPdf, readDocument, toJpegBase64 } from '../../lib/ocr'
import { useLogin } from '../../lib/storage'
import ResultView from './ResultView'
import Waiting from './Waiting'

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
