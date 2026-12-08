import { useRef, useState } from 'react'
import Icon from './Icon'

// 브라우저 음성 인식 (안드로이드 크롬, 아이폰 사파리 14.5 이상). 소리는 브라우저·휴대폰 회사가 글자로 바꿈
type Recognition = {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** 🎤 말로 입력. 지원하지 않는 브라우저에서는 아무것도 그리지 않음 */
export default function VoiceButton({
  onText,
  label = '말로 입력',
  big,
}: {
  onText: (text: string) => void
  label?: string
  big?: boolean
}) {
  const [listening, setListening] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const Ctor = recognitionCtor()
  if (!Ctor) return null

  const toggle = () => {
    if (listening) {
      rec.current?.stop()
      return
    }
    const r = new Ctor()
    r.lang = 'ko-KR'
    r.interimResults = false
    r.onresult = (e) => {
      const text = Array.from(e.results)
        .map((x) => x[0].transcript)
        .join(' ')
        .trim()
      if (text) onText(text)
    }
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    setListening(true)
    r.start()
  }

  return (
    <button type="button" className={`voice-btn${big ? ' big' : ''}${listening ? ' on' : ''}`} onClick={toggle} aria-pressed={listening}>
      <Icon name="mic" size={big ? 28 : 20} />
      {listening ? '듣는 중… 다 말하면 누르세요' : label}
    </button>
  )
}
