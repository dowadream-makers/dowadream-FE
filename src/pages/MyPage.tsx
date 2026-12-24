import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { updateNickname, withdraw } from '../api/auth'
import { errorMessage } from '../api/client'
import FormField from '../components/FormField'
import Icon from '../components/Icon'
import { ConfirmModal, SoonPill, SoonSheet } from '../components/Overlay'
import RegionSheet from '../components/RegionSheet'
import { AppBar, FontButton, Screen } from '../components/Screen'
import TabBar from '../components/TabBar'
import { KEYS, useLogin, useRegion, useStored } from '../lib/storage'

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
  const [open, setOpen] = useState<'visited' | 'logout' | 'withdraw' | null>(null)
  const [, setFavorites] = useStored(KEYS.favorites)
  const [, setRecentSymptoms] = useStored(KEYS.recentSymptoms)
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)

  const leave = async () => {
    if (!info) return
    setOpen(null)
    setLeaving(true)
    setLeaveError(null)
    try {
      await withdraw(info.token)
      setFavorites(null)
      setRecentSymptoms(null)
      logout()
    } catch (e) {
      setLeaveError(errorMessage(e))
    } finally {
      setLeaving(false)
    }
  }

  const rows = [
    { icon: 'pin', box: { background: 'var(--blush)', color: 'var(--pink)' }, t: '검색 지역', d: region, onClick: () => setRegionOpen(true) },
    { icon: 's-info', box: { background: '#EEF6FF' }, t: '서비스 안내', d: '시연 데이터와 의료 안내 범위', onClick: () => navigate('/about') },
    { icon: 'shield', box: { background: 'var(--blush)', color: 'var(--pink)' }, t: '약관·개인정보 안내', d: '이용약관 · 개인정보 · 위치 정보', onClick: () => navigate('/terms') },
  ]

  return (
    <Screen>
      <AppBar title="내 정보" right={<FontButton />} />
      <div className="content">
        {loggedIn ? (
          <>
            <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
              <div className="round-ic" style={{ background: 'var(--blush)', width: 60, height: 60, margin: 0 }}>
                <Icon name="user" size={32} style={{ color: 'var(--pink)' }} />
              </div>
              <div style={{ flex: '1 1 130px', minWidth: 0 }}>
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
              <button className="tile" style={{ height: 120, border: 0, gap: 6 }} onClick={() => setOpen('visited')}>
                <Icon name="s-ok" size={34} />
                다녀온 병원
                <SoonPill />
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
              관심 병원, 문서 쉽게 보기, 생활 도움을 쓸 때만 로그인해 주세요.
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
                <div className="t">
                  {r.t}
                </div>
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
        {loggedIn && (
          <button className="btn btn-ghost" style={{ fontSize: 16, color: 'var(--ink-2)' }} disabled={leaving} onClick={() => setOpen('withdraw')}>
            {leaving ? '탈퇴하는 중…' : '회원 탈퇴'}
          </button>
        )}
        {leaveError && (
          <div className="form-err" role="alert">
            {leaveError}
          </div>
        )}
      </div>
      <TabBar />
      {regionOpen && <RegionSheet onClose={() => setRegionOpen(false)} />}
      {open === 'visited' && (
        <SoonSheet title="다녀온 병원" onClose={() => setOpen(null)}>
          아직 다녀온 병원을 모아 보여 드릴 수 없어요.
          <br />
          자주 가는 병원은 별을 눌러 관심 병원에 모아 두세요.
        </SoonSheet>
      )}
      {open === 'logout' && (
        <ConfirmModal
          title="로그아웃할까요?"
          confirmLabel="로그아웃"
          onConfirm={() => {
            logout()
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        >
          관심 병원 목록은 이 휴대폰에 그대로 남아요.
        </ConfirmModal>
      )}
      {open === 'withdraw' && (
        <ConfirmModal title="정말 탈퇴할까요?" confirmLabel="탈퇴하기" onConfirm={leave} onClose={() => setOpen(null)}>
          이름·아이디·이메일과 관심 병원이 지워지고, 보낸 도움 요청은 취소돼요. 다시 되돌릴 수 없어요.
        </ConfirmModal>
      )}
    </Screen>
  )
}
