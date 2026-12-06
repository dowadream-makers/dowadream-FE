import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { FEATURED_CATEGORY, useSymptoms } from '../api/symptoms'
import type { Symptom } from '../api/types'
import Icon from '../components/Icon'
import { Modal, SoonSheet } from '../components/Overlay'
import { AppBar, ErrorState, FontButton, Screen } from '../components/Screen'
import { SYMPTOM_GUIDES } from '../lib/symptomGuide'

/** 03 증상 선택 · 04 증상 더 보기 · 05 확인 경고 */
export default function SymptomPage() {
  const { data, isPending, error, refetch } = useSymptoms()
  // 병원 검색에는 증상 하나만 쓰므로 하나만 고르게 함. 다른 것을 누르면 바뀐 것이 바로 보임
  const [picked, setPicked] = useState<Symptom | null>(null)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [search, setSearch] = useState('')
  const [confirming, setConfirming] = useState(false)
  const navigate = useNavigate()

  const toggle = (s: Symptom) => {
    if (s.emergency) return navigate('/emergency')
    setPicked((cur) => (cur?.id === s.id ? null : s))
  }

  const chip = (s: Symptom) => {
    if (s.emergency) {
      return (
        <button key={s.id} className="chip em" onClick={() => toggle(s)}>
          <Icon name="siren" size={18} style={{ flex: 'none' }} />
          {s.name}
        </button>
      )
    }
    const on = picked?.id === s.id
    return (
      <button key={s.id} className={`chip${on ? ' on' : ''}`} onClick={() => toggle(s)} aria-pressed={on}>
        <span className="m">{on ? '✓' : '＋'}</span>
        {s.name}
      </button>
    )
  }

  const goHospitals = () => {
    if (!picked) return
    const qs = new URLSearchParams()
    if (picked.deptCode) qs.set('dept', picked.deptCode)
    qs.set('symptom', picked.name)
    navigate(`/hospitals?${qs}`)
  }

  const featured = data?.filter((s) => s.category === FEATURED_CATEGORY) ?? []
  const others = data?.filter((s) => s.category !== FEATURED_CATEGORY && s.name.includes(search.trim())) ?? []
  const categories = [...new Set(others.map((s) => s.category))]

  return (
    <Screen>
      <AppBar title="증상 선택" back right={<FontButton />} />
      <div className="content">
        {isPending && <p className="state">증상을 불러오는 중이에요…</p>}
        {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
        {data && !more && (
          <>
            <h2 style={{ fontSize: 29, fontWeight: 900, letterSpacing: -0.6 }}>
              <span className="h-under">어디가 불편하세요?</span>
            </h2>
            <p className="muted" style={{ fontSize: 16, margin: '6px 0 16px', fontWeight: 600 }}>
              하나를 골라 주세요. 빨간 증상은 119 안내로 가요.
            </p>
            <div className="chips">{featured.map(chip)}</div>
            {picked && <GuideCard symptom={picked} />}
            <button className="btn btn-line btn-sm" style={{ marginTop: 12 }} onClick={() => setMore(true)}>
              다른 증상 더 보기 ▾
            </button>
            <button
              className="btn btn-sm"
              onClick={() => setVoiceOpen(true)}
              style={{ marginTop: 12, background: 'var(--teal-soft)', color: 'var(--teal-ink)', border: '2px dashed var(--teal)' }}
            >
              <Icon name="mic" />
              말로 증상 말하기
            </button>
            <p className="note" style={{ textAlign: 'center', marginTop: 6 }}>
              음성 인식 연동 확인 중
            </p>
          </>
        )}
        {data && more && (
          <>
            <label className="field">
              <Icon name="search" size={22} style={{ color: 'var(--teal)' }} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="증상 이름 찾기 (예: 눈, 소변, 귀)" />
            </label>
            {categories.map((c) => (
              <div key={c}>
                <div className="cat">{c}</div>
                <div className="chips sm">{others.filter((s) => s.category === c).map(chip)}</div>
              </div>
            ))}
            {categories.length === 0 && <p className="state">찾는 증상이 없어요.</p>}
            {picked && <GuideCard symptom={picked} />}
          </>
        )}
      </div>
      <div className="bottom-bar">
        <button className="btn btn-pink" disabled={!picked} style={{ opacity: picked ? 1 : 0.5 }} onClick={() => setConfirming(true)}>
          {picked ? `${picked.name} · 병원 찾기` : '증상을 골라 주세요'}
          {picked && <Icon name="next" size={22} />}
        </button>
        {more ? (
          <button className="btn btn-line btn-sm" style={{ marginTop: 10 }} onClick={() => setMore(false)}>
            다른 증상 접기 ▴
          </button>
        ) : (
          <Link
            to="/emergency"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, fontSize: 17, fontWeight: 800, color: 'var(--red-ink)' }}
          >
            <Icon name="kit" size={22} />
            응급 증상이 있나요? 119 안내 ›
          </Link>
        )}
      </div>
      {voiceOpen && (
        <SoonSheet title="말로 증상 말하기" onClose={() => setVoiceOpen(false)}>
          아직 말로는 찾을 수 없어요.
          <br />
          화면의 증상을 눌러 골라 주세요.
        </SoonSheet>
      )}
      {confirming && (
        <Modal onClose={() => setConfirming(false)}>
          <div className="round-ic pulse" style={{ background: 'var(--amber-soft)' }}>
            <Icon name="s-wait" size={44} />
          </div>
          <h3>
            증상에 맞는 병원인지
            <br />꼭 확인하세요
          </h3>
          <p>
            가기 전에 병원에 <b style={{ color: 'var(--ink)' }}>전화로</b> 물어보세요.
          </p>
          <button className="btn btn-pink" onClick={goHospitals}>
            확인했어요
          </button>
        </Modal>
      )}
    </Screen>
  )
}

/** 고른 증상의 참고 안내: 의심할 수 있는 경우 → 진료과 → 미루면 안 되는 증상. 진단이 아님 */
function GuideCard({ symptom }: { symptom: Symptom }) {
  const g = SYMPTOM_GUIDES[symptom.name]
  if (!g) return null
  return (
    <section className="card" style={{ marginTop: 16 }} aria-live="polite">
      <div style={{ fontSize: 19, fontWeight: 900 }}>
        <Icon name="steth" size={22} style={{ verticalAlign: -4, marginRight: 6, color: 'var(--teal)' }} />
        이런 경우일 수 있어요
      </div>
      <ul style={{ margin: '8px 0 0', paddingLeft: 22, fontSize: 18, fontWeight: 700, lineHeight: 1.6 }}>
        {g.maybe.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      {symptom.deptName && (
        <div className="tip" style={{ marginTop: 12, fontSize: 18 }}>
          <Icon name="dept" size={22} style={{ flex: 'none' }} />
          <span>
            <b>{symptom.deptName}</b>에 가 보세요
          </span>
        </div>
      )}
      <p className="note" style={{ marginTop: 8, fontSize: 17 }}>
        {g.when}
      </p>
      <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--red-soft)', color: 'var(--red-ink)' }}>
        <div style={{ fontSize: 17, fontWeight: 900 }}>이럴 땐 미루지 말고 진료받으세요</div>
        <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 17, fontWeight: 700, lineHeight: 1.55 }}>
          {g.urgent.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
        <Link to="/emergency" style={{ display: 'block', marginTop: 8, fontSize: 16, fontWeight: 800, color: 'var(--red-ink)' }}>
          숨쉬기 힘들거나 쓰러질 것 같으면 119 ›
        </Link>
      </div>
      <p className="note" style={{ marginTop: 10, fontSize: 15 }}>
        참고 안내예요. 정확한 진단은 의사가 해요.
        <br />
        출처:{' '}
        {g.sources.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ', '}
            <a href={s.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
              {s.title}
            </a>
          </span>
        ))}
      </p>
    </section>
  )
}
