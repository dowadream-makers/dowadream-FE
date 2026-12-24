import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { errorMessage } from '../api/client'
import { SYMPTOM_AREAS, isFeatured, useSymptoms } from '../api/symptoms'
import type { Symptom } from '../api/types'
import Icon from '../components/Icon'
import { Modal, SoonSheet } from '../components/Overlay'
import { AppBar, ErrorState, FontButton, LoadingState, Screen } from '../components/Screen'
import { useRecentSymptoms } from '../lib/storage'
import { SYMPTOM_GUIDES } from '../lib/symptomGuide'
import { searchDept, searchSymptoms } from '../lib/symptomSearch'

/** 03 증상 선택(많이 찾는 증상 + 부위 칸) · 04 부위별 증상(?area=) · 이름으로 찾기(?find=1) · 05 확인 경고 */
export default function SymptomPage() {
  const { data, isPending, error, refetch } = useSymptoms()
  // 병원 검색에는 증상 하나만 쓰므로 하나만 고르게 함. 다른 것을 누르면 바뀐 것이 바로 보임
  const [picked, setPicked] = useState<Symptom | null>(null)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [confirming, setConfirming] = useState(false)
  const recentStore = useRecentSymptoms()
  const navigate = useNavigate()
  // 부위·찾기 화면은 주소에 남겨서 휴대폰 뒤로 가기로 첫 화면에 돌아오게 함
  const [params, setParams] = useSearchParams()
  const areaName = params.get('area')
  const area = SYMPTOM_AREAS.find((a) => a.name === areaName)
  const finding = params.get('find') === '1'

  const open = (next: Record<string, string>) => {
    setSearch('') // 고른 증상은 남겨 둠. 아래 버튼에 계속 보임
    setParams(next)
  }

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
    recentStore.add(picked.name)
    const qs = new URLSearchParams()
    if (picked.deptCode) qs.set('dept', picked.deptCode)
    qs.set('symptom', picked.name)
    navigate(`/hospitals?${qs}`)
  }

  // 서버가 이미 많이 찾는 순으로 줌
  const featured = data?.filter(isFeatured) ?? []
  const recent = recentStore.names.flatMap((n) => data?.find((s) => s.name === n) ?? [])
  const inArea = area ? (data?.filter((s) => s.category === area.name) ?? []) : []
  const areaDept = inArea.find((s) => s.deptName)?.deptName
  const q = search.trim()
  const found = q ? searchSymptoms(data ?? [], q) : []
  const deptHit = q ? searchDept(q) : undefined
  /** 고른 증상이 지금 보이는 목록에 있을 때만 그 아래에 안내를 붙임 */
  const guideFor = (list: Symptom[]) => picked && list.includes(picked) && <GuideCard symptom={picked} />
  // 서버에 증상이 있는 부위만 칸으로 보여 줌(예전 서버에서도 빈 칸이 안 생기게)
  const areas = SYMPTOM_AREAS.filter((a) => data?.some((s) => s.category === a.name))

  const backPill = (
    <button className="btn btn-line btn-sm" onClick={() => open({})}>
      ‹ 다른 곳 고르기
    </button>
  )

  return (
    <Screen>
      <AppBar title="증상 선택" back right={<FontButton />} />
      <div className="content">
        {isPending && <LoadingState message="증상을 불러오는 중이에요…" />}
        {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
        {data && area && (
          <>
            {backPill}
            <h2 style={{ fontSize: 29, fontWeight: 900, letterSpacing: -0.6, marginTop: 16 }}>
              <span className="h-under">{area.name}</span>
            </h2>
            <p className="muted" style={{ fontSize: 17, margin: '6px 0 14px', fontWeight: 600 }}>
              {areaDept ? `${areaDept}로 안내해요. ` : ''}하나를 골라 주세요.
            </p>
            <div className="chips one">{inArea.map(chip)}</div>
            {guideFor(inArea)}
          </>
        )}
        {data && !area && finding && (
          <>
            {backPill}
            <label className="field" style={{ marginTop: 14 }}>
              <Icon name="search" size={22} style={{ color: 'var(--teal)' }} />
              <input autoFocus aria-label="증상 이름" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="증상 이름 (예: 감기, 두통)" />
            </label>
            {q && <div className="chips one" style={{ marginTop: 14 }}>{found.map(chip)}</div>}
            {deptHit && (
              <Link to={`/hospitals?dept=${deptHit.dept}`} className="btn btn-line" style={{ marginTop: 14 }}>
                {deptHit.name} · {deptHit.deptName} 병원 찾기
                <Icon name="next" size={22} />
              </Link>
            )}
            {q && found.length === 0 && !deptHit && <p className="state">찾는 증상이 없어요. 아픈 곳을 눌러 골라 주세요.</p>}
            {guideFor(found)}
          </>
        )}
        {data && !area && !finding && (
          <>
            <h2 style={{ fontSize: 29, fontWeight: 900, letterSpacing: -0.6 }}>
              <span className="h-under">어디가 불편하세요?</span>
            </h2>
            {recent.length > 0 && (
              <>
                <div className="cat cat-row">
                  최근에 고른 증상
                  <button className="field-btn" onClick={recentStore.clear}>
                    지우기
                  </button>
                </div>
                <div className="chips">{recent.map(chip)}</div>
                {guideFor(recent)}
              </>
            )}
            <div className="cat" style={recent.length > 0 ? { marginTop: 18 } : undefined}>
              어르신이 많이 찾는 증상
            </div>
            <div className="chips">{featured.filter((s) => !recent.includes(s)).map(chip)}</div>
            {guideFor(featured.filter((s) => !recent.includes(s)))}
            <div className="cat" style={{ marginTop: 18 }}>
              아픈 곳을 눌러 보세요
            </div>
            <div className="zones">
              {areas.map((a) => (
                <button key={a.name} className="chip zone" onClick={() => open({ area: a.name })}>
                  <span className="zone-emoji" aria-hidden>
                    {a.emoji}
                  </span>
                  {a.label}
                </button>
              ))}
            </div>
            <div className="link-row">
              <button onClick={() => open({ find: '1' })}>
                <Icon name="search" size={20} />
                이름으로 찾기
              </button>
              <span aria-hidden>·</span>
              <button onClick={() => setVoiceOpen(true)}>
                <Icon name="mic" size={20} />
                말로 찾기
              </button>
            </div>
          </>
        )}
      </div>
      <div className="bottom-bar">
        <button className="btn btn-pink" disabled={!picked} onClick={() => setConfirming(true)}>
          {picked ? `${picked.name} · 병원 찾기` : '증상을 골라 주세요'}
          {picked && <Icon name="next" size={22} />}
        </button>
        {!area && !finding && (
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
        <Modal label="증상에 맞는 병원인지 확인" onClose={() => setConfirming(false)}>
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
