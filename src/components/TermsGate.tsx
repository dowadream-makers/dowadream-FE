import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { KEYS, useStored } from '../lib/storage'
import { TERMS, TERMS_VERSION } from '../lib/terms'
import Icon from './Icon'

/** 동의 화면을 띄우지 않는 경로: 약관 보기 자체, 운영자 화면, 소셜 로그인 돌아오는 길 */
const SKIP = ['/terms', '/admin', '/login/callback']

/**
 * 처음 이용할 때 한 번: 약관 요점과 "동의하고 시작하기".
 * 필수 2개(이용약관·개인정보)만 동의를 받고, 위치·의료 안내는 읽어 보시라고 함께 보여 줌.
 * 어르신이 체크칸 여러 개를 누르지 않아도 되게 큰 버튼 하나로 동의한다.
 */
export default function TermsGate() {
  const [agreed, setAgreed] = useStored(KEYS.termsAgreed)
  const { pathname } = useLocation()
  const [checked, setChecked] = useState(false)
  if (agreed === TERMS_VERSION || SKIP.some((p) => pathname.startsWith(p)) || pathname === '/hospital') return null

  return (
    <div className="overlay" role="dialog" aria-modal aria-labelledby="terms-h">
      <div className="dim" />
      <div className="sheet anim-in terms-sheet">
        <div className="grab" />
        <h2 id="terms-h" className="terms-h">
          도와드림을 쓰기 전에
          <br />
          확인해 주세요
        </h2>
        <ul className="terms-list">
          {TERMS.map((t) => (
            <li key={t.id}>
              <Icon
                name={t.required ? 'shield' : 's-info'}
                size={22}
                style={{
                  color: t.required ? 'var(--pink)' : 'var(--teal)',
                  flex: 'none',
                  marginTop: 2,
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>
                  {t.title} <span className={t.required ? 'terms-req' : 'terms-opt'}>{t.required ? '필수' : '안내'}</span>
                </b>
                <p>{t.short}</p>
              </div>
              <Link to={`/terms#${t.id}`} className="terms-see">
                보기
              </Link>
            </li>
          ))}
        </ul>
        <label className="terms-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>이용약관과 개인정보 처리 안내를 읽었고 동의해요 (만 14세 이상)</span>
        </label>
        <button className="btn btn-pink" disabled={!checked} onClick={() => setAgreed(TERMS_VERSION)}>
          동의하고 시작하기
        </button>
        <p className="note" style={{ textAlign: 'center', marginTop: 8 }}>
          동의 내용은 이 휴대폰에만 저장돼요. 내 정보에서 다시 볼 수 있어요.
        </p>
      </div>
    </div>
  )
}
