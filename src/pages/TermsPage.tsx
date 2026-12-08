import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { AppBar, FontButton, Screen } from '../components/Screen'
import { TERMS, TERMS_VERSION } from '../lib/terms'

/** 이용약관·개인정보 처리 안내 전체 보기 (/terms#privacy 처럼 바로 그 칸으로) */
export default function TermsPage() {
  const { hash } = useLocation()
  useEffect(() => {
    // App이 화면을 바꿀 때 맨 위로 올리므로, 그 뒤에 해당 칸으로 내려감
    if (!hash) return
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 50)
    return () => clearTimeout(t)
  }, [hash])

  return (
    <Screen>
      <AppBar title="약관·개인정보 안내" back right={<FontButton />} />
      <div className="content">
        {TERMS.map((t) => (
          <section key={t.id} id={t.id} className="card terms-doc">
            <h2>{t.title}</h2>
            {t.sections.map((s) => (
              <div key={s.h}>
                <h3>{s.h}</h3>
                {s.body.map((b) => (
                  <p key={b}>{b}</p>
                ))}
              </div>
            ))}
          </section>
        ))}
        <p className="note" style={{ margin: '4px 4px 20px' }}>
          시행일 {TERMS_VERSION} · 도와드림 팀(인덕대학교 메이커톤)
        </p>
      </div>
    </Screen>
  )
}
