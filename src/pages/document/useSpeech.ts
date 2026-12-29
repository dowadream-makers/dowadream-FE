import { useEffect, useState } from 'react'

export function useSpeech() {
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
