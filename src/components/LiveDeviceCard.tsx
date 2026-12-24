import { Link } from 'react-router'
import { DEMO_DEVICE_ID, LIVE_REFRESH_MS, useDeviceStatus } from '../api/devices'
import { useHospital } from '../api/hospitals'
import { timeAgo } from '../lib/format'
import { DEFAULT_COORDS } from '../lib/location'
import Icon from './Icon'
import { WaitBox } from './Waiting'

/** 홈: 출입 감지 장치가 센 시연 병원 대기 인원 (로그인 없이). 장치가 없으면 아무것도 안 보임 */
export default function LiveDeviceCard() {
  const device = useDeviceStatus(DEMO_DEVICE_ID).data
  const hospital = useHospital(String(device?.hospitalId ?? ''), DEFAULT_COORDS, LIVE_REFRESH_MS, !!device).data
  if (!device || !hospital) return null

  return (
    <>
      <div className="sec-h">
        지금 대기실 <span className="pill pill-blush">시연 장치</span>
      </div>
      <Link to={`/hospitals/${hospital.id}`} className="card" style={{ display: 'block' }} data-testid="live-device-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 19, fontWeight: 900 }}>
          {hospital.name}
          <Icon name="next" size={20} style={{ color: 'var(--ink-2)' }} />
        </div>
        <WaitBox waiting={hospital.waiting} emptyText="지금은 인원을 셀 수 없어요" />
        <div style={{ marginTop: 8, fontSize: 14, fontWeight: 700, color: device.online ? 'var(--teal-ink)' : 'var(--ink-2)' }}>
          {device.online ? '● 장치 연결됨' : '○ 장치 연결 끊김'}
          {device.lastSeenAt && ` · ${timeAgo(device.lastSeenAt)} 보고`}
          {hospital.waiting?.source === 'ADMIN' && ' · 지금은 직원 입력값'}
        </div>
      </Link>
    </>
  )
}
