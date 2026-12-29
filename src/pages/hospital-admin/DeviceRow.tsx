import { useState } from 'react'
import { deleteDevice, renameDevice, renewDeviceKey, setDeviceMode, type AdminDevice } from '../../api/admin'
import { timeAgo } from '../../lib/format'
import { useAction } from '../../lib/useAction'
import type { OnError } from '../admin/adminSession'

export default function DeviceRow({
  d,
  token,
  isSuper,
  onError,
  onChanged,
  onKey,
}: {
  d: AdminDevice
  token: string
  isSuper: boolean
  onError: OnError
  onChanged: () => void
  onKey: (key: string) => void
}) {
  const [mode, setMode] = useState<'rename' | 'key' | 'delete' | null>(null)
  const [name, setName] = useState(d.roomName ?? '')
  const act = useAction(onError)
  const done = () => (setMode(null), onChanged())

  return (
    <div className="hosp-device">
      <div className="hosp-device-top">
        <div>
          <b style={{ fontSize: 18 }}>{d.roomName ?? '이름 없음'}</b>
          <div className="note">
            장치 ID {d.id}
            {d.mode === 'DEMO' && ' · 시연 모드'}
          </div>
        </div>
        <span className={`hosp-dot ${d.online ? 'on' : ''}`}>{d.online ? '켜짐' : '꺼짐'}</span>
      </div>
      <div className="note">
        {d.lastSeenAt ? `${timeAgo(d.lastSeenAt)} 보고` : '아직 보고가 없어요. 보드 설정을 확인해 주세요.'}
        {d.online && d.lastWaiting !== null && ` · 지금 ${d.lastWaiting}명 셈`}
      </div>
      <div className="admin-inline" style={{ marginTop: 6 }}>
        <button className="admin-link" onClick={() => setMode(mode === 'rename' ? null : 'rename')}>
          이름 바꾸기
        </button>
        <button className="admin-link" onClick={() => setMode(mode === 'key' ? null : 'key')}>
          키 다시 만들기
        </button>
        <button className="admin-link admin-danger" onClick={() => setMode(mode === 'delete' ? null : 'delete')}>
          빼기
        </button>
        {isSuper && (
          <button
            className="admin-link"
            disabled={act.busy}
            onClick={() => act.run(() => setDeviceMode(token, d.id, d.mode === 'DEMO' ? 'NORMAL' : 'DEMO'), onChanged)}
          >
            {d.mode === 'DEMO' ? '시연 모드 끄기' : '시연 모드 켜기'} (전체 관리자)
          </button>
        )}
      </div>
      {mode === 'rename' && (
        <div className="admin-inline" style={{ marginTop: 6 }}>
          <input className="admin-input" style={{ flex: 1 }} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          <button
            className="admin-btn"
            disabled={act.busy || !name.trim()}
            onClick={() => act.run(() => renameDevice(token, d.id, name.trim()), done)}
          >
            저장
          </button>
        </div>
      )}
      {mode === 'key' && (
        <Confirm
          text="새 키를 만들면 지금 키는 바로 안 먹혀요. 보드 설정 화면에 새 키를 다시 넣어야 해요."
          yes="새 키 만들기"
          busy={act.busy}
          onNo={() => setMode(null)}
          onYes={() => act.run(async () => onKey((await renewDeviceKey(token, d.id)).key), done)}
        />
      )}
      {mode === 'delete' && (
        <Confirm
          text="이 장치와 지금까지의 보고 기록을 지워요. 되돌릴 수 없어요."
          yes="빼기"
          danger
          busy={act.busy}
          onNo={() => setMode(null)}
          onYes={() => act.run(() => deleteDevice(token, d.id), done)}
        />
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </div>
  )
}

function Confirm({
  text,
  yes,
  danger,
  busy,
  onYes,
  onNo,
}: {
  text: string
  yes: string
  danger?: boolean
  busy: boolean
  onYes: () => void
  onNo: () => void
}) {
  return (
    <div className="hosp-confirm">
      <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{text}</p>
      <div className="admin-inline">
        <button className="admin-btn" style={danger ? { background: 'var(--red)' } : undefined} disabled={busy} onClick={onYes}>
          {yes}
        </button>
        <button className="admin-link" onClick={onNo}>
          아니요
        </button>
      </div>
    </div>
  )
}
