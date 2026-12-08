import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { updateNickname } from '../api/auth'
import { errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { Modal, Sheet, SoonSheet } from '../components/Overlay'
import RegionSheet from '../components/RegionSheet'
import { AppBar, FontButton, Screen } from '../components/Screen'
import TabBar from '../components/TabBar'
import { useLogin, useRegion } from '../lib/storage'

const PROVIDER_NAMES = { local: '아이디', kakao: '카카오', naver: '네이버', google: '구글' } as const

/** 13 내 정보 · 15 내 정보(로그인 후) */
export default function MyPage() {
  const { loggedIn, info, login, logout } = useLogin()
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')
  const [nickError, setNickError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const saveNickname = async () => {
    if (!info) return
    setSaving(true)
    setNickError(null)
    try {
      const me = await updateNickname(info.token, nickname.trim())
      login({ ...info, nickname: me.nickname })
      setEditing(false)
    } catch (e) {
      setNickError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  const navigate = useNavigate()
  const [region] = useRegion()
  const [regionOpen, setRegionOpen] = useState(false)
  const [open, setOpen] = useState<'settings' | 'visited' | 'about' | 'logout' | null>(null)

  const rows = [
    { icon: 'gear', box: { background: 'var(--teal-soft)', color: 'var(--teal-ink)' }, t: '편의 설정', d: '읽기 속도 · 주소 · 연락처', onClick: () => setOpen('settings') },
    { icon: 'pin', box: { background: 'var(--blush)', color: 'var(--pink)' }, t: '검색 지역', d: region, onClick: () => setRegionOpen(true) },
    { icon: 's-info', box: { background: '#EEF6FF' }, t: '서비스 안내', d: '시연 데이터와 의료 안내 범위', onClick: () => setOpen('about') },
    { icon: 'shield', box: { background: 'var(--blush)', color: 'var(--pink)' }, t: '약관·개인정보 안내', d: '이용약관 · 개인정보 · 위치 정보', onClick: () => navigate('/terms') },
  ]

  return (
    <Screen>
      <AppBar title="내 정보" right={<FontButton />} />
      <div className="content">
        {loggedIn ? (
          <>
            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="round-ic" style={{ background: 'var(--blush)', width: 60, height: 60, margin: 0 }}>
                <Icon name="user" size={32} style={{ color: 'var(--pink)' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 21, fontWeight: 900 }}>{info?.nickname ?? '도와드림 이용자'}님</div>
                <div className="pill pill-blush" style={{ marginTop: 4 }}>
                  {info && PROVIDER_NAMES[info.provider]}로 로그인
                </div>
              </div>
              {!editing && (
                <button
                  className="field-btn"
                  onClick={() => {
                    setNickname(info?.nickname ?? '')
                    setNickError(null)
                    setEditing(true)
                  }}
                >
                  이름 바꾸기
                </button>
              )}
            </div>
            {editing && (
              <div className="card" style={{ marginTop: 14 }}>
                <FormField
                  label="앱에서 부를 이름"
                  value={nickname}
                  onChange={setNickname}
                  maxLength={20}
                  hint="20자까지 넣을 수 있어요."
                  error={nickError}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
                  <button className="btn btn-line btn-sm" onClick={() => setEditing(false)}>
                    취소
                  </button>
                  <button className="btn btn-pink btn-sm" disabled={saving || !nickname.trim()} onClick={saveNickname}>
                    {saving ? '저장 중…' : '저장'}
                  </button>
                </div>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 14 }}>
              <Link to="/hospitals?tab=fav" className="tile" style={{ height: 120 }}>
                <Icon name="star" size={34} style={{ color: 'var(--pink)' }} />
                관심 병원
              </Link>
              <button className="tile" style={{ height: 120, border: 0 }} onClick={() => setOpen('visited')}>
                <Icon name="s-ok" size={34} />
                다녀온 병원
              </button>
            </div>
          </>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '22px 18px' }}>
            <div className="round-ic" style={{ background: 'var(--blush)', width: 68, height: 68, marginBottom: 10 }}>
              <Icon name="user" size={36} style={{ color: 'var(--pink)' }} />
            </div>
            <div style={{ fontSize: 21, fontWeight: 900 }}>로그인 없이도 쓸 수 있어요</div>
            <p className="muted" style={{ fontSize: 16, margin: '6px 0 14px', fontWeight: 600 }}>
              관심 병원 저장만 로그인이 필요해요.
            </p>
            <Link to="/login" className="btn btn-pink btn-sm">
              로그인 / 처음 시작하기
            </Link>
          </div>
        )}
        <div className="card" style={{ marginTop: 14, padding: '4px 16px' }}>
          {rows.map((r) => (
            <button key={r.t} className="row" onClick={r.onClick}>
              <span className="ic-box" style={r.box}>
                <Icon name={r.icon} size={26} />
              </span>
              <div>
                <div className="t">{r.t}</div>
                <div className="d">{r.d}</div>
              </div>
              <Icon name="next" size={22} className="chev" />
            </button>
          ))}
        </div>
        {loggedIn && (
          <button className="btn btn-ghost" style={{ marginTop: 6 }} onClick={() => setOpen('logout')}>
            로그아웃
          </button>
        )}
      </div>
      <TabBar />
      {regionOpen && <RegionSheet onClose={() => setRegionOpen(false)} />}
      {open === 'settings' && (
        <SoonSheet title="편의 설정" onClose={() => setOpen(null)}>
          아직 바꿀 수 있는 설정이 없어요.
          <br />
          글자는 위의 "글자 크게"로 키울 수 있어요.
        </SoonSheet>
      )}
      {open === 'visited' && (
        <SoonSheet title="다녀온 병원" onClose={() => setOpen(null)}>
          아직 다녀온 병원을 모아 보여 드릴 수 없어요.
          <br />
          자주 가는 병원은 별을 눌러 관심 병원에 모아 두세요.
        </SoonSheet>
      )}
      {open === 'about' && (
        <Sheet title="서비스 안내" onClose={() => setOpen(null)}>
          <ul style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.6, padding: '6px 0 16px 20px' }}>
            <li>도와드림은 증상에 맞는 진료과와 가까운 병원을 알려 드려요. 병을 진단하지는 않아요.</li>
            <li>가기 전에 꼭 병원에 전화로 물어보세요.</li>
            <li>병원 정보는 건강보험심사평가원·국립중앙의료원 자료예요. 시연용 가상 병원은 병원 정보 화면에 따로 적혀 있어요.</li>
            <li>대기 인원은 병원에 둔 장치나 병원 직원이 알려 준 값이에요. 값이 없는 병원은 대기 칸을 비워 둬요. 참고로 전국 외래 평균 대기는 약 17분이에요(2024 의료서비스 경험조사).</li>
            <li>위험한 증상은 119에 연락하세요.</li>
          </ul>
          <button className="btn btn-pink" onClick={() => setOpen(null)}>
            알겠어요
          </button>
        </Sheet>
      )}
      {open === 'logout' && (
        <Modal onClose={() => setOpen(null)}>
          <h3>로그아웃할까요?</h3>
          <p>관심 병원 목록은 이 휴대폰에 그대로 남아요.</p>
          <button
            className="btn btn-pink"
            onClick={() => {
              logout()
              setOpen(null)
            }}
          >
            로그아웃
          </button>
          <button className="btn btn-ghost" onClick={() => setOpen(null)}>
            취소
          </button>
        </Modal>
      )}
    </Screen>
  )
}
