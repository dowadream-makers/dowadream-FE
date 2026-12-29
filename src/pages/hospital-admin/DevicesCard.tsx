import { useState } from 'react'
import { createDevice, setWaitingFactor } from '../../api/admin'
import { useAction } from '../../lib/useAction'
import DeviceRow from './DeviceRow'
import KeyPanel from './KeyPanel'
import Section, { type CardProps } from './Section'

/** ② 장치 */
export default function DevicesCard({ token, data, onError, reload }: CardProps) {
  const h = data.hospital
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [issued, setIssued] = useState<{
    id: string
    deviceKey: string
    title: string
  } | null>(null)
  const act = useAction(onError)
  const factor = data.waitingFactor
  const step = (d: number) => Math.round(Math.min(1.5, Math.max(0.5, factor + d)) * 10) / 10

  return (
    <Section num="2" title="장치">
      {issued && <KeyPanel {...issued} onDone={() => setIssued(null)} />}
      {data.devices.length === 0 && !issued && (
        <p className="muted">아직 등록된 장치가 없어요. 대기실 천장에 단 장치를 등록하면 인원을 저절로 세요.</p>
      )}
      {data.devices.map((d) => (
        <DeviceRow
          key={d.id}
          d={d}
          token={token}
          isSuper={data.isSuper}
          onError={onError}
          onChanged={reload}
          onKey={(key) =>
            setIssued({
              id: d.id,
              deviceKey: key,
              title: `${d.roomName ?? d.id} 새 키`,
            })
          }
        />
      ))}

      {adding ? (
        <div className="hosp-panel">
          <div className="admin-inline">
            <input
              className="admin-input"
              style={{ flex: 1 }}
              maxLength={30}
              placeholder="어디에 달았나요? (예: 1진료실 앞)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="admin-btn"
              disabled={act.busy || !name.trim()}
              onClick={() =>
                act.run(
                  async () => {
                    const r = await createDevice(token, h.id, name.trim())
                    setIssued({
                      id: r.device.id,
                      deviceKey: r.key,
                      title: `${r.device.roomName} 등록됨`,
                    })
                  },
                  () => (setName(''), setAdding(false), reload()),
                )
              }
            >
              등록
            </button>
            <button className="admin-link" onClick={() => setAdding(false)}>
              그만두기
            </button>
          </div>
        </div>
      ) : (
        <button className="btn btn-tline hosp-btn" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
          + 장치 등록
        </button>
      )}

      {data.devices.length > 0 && (
        <div className="hosp-panel">
          <b>장치 숫자가 실제와 다를 때</b>
          <p className="note" style={{ margin: '4px 0 10px' }}>
            앱 인원 = 장치가 센 인원 × <b>{factor.toFixed(1)}</b> (보호자까지 세는 걸 줄이는 값). 바꾸면 다음 보고(1분 안)부터 반영돼요.
          </p>
          <div className="hosp-actions">
            <button
              className="btn btn-line hosp-btn"
              disabled={act.busy || factor <= 0.5}
              onClick={() => act.run(() => setWaitingFactor(token, h.id, step(-0.1)), reload)}
            >
              많게 나와요 (줄이기)
            </button>
            <button
              className="btn btn-line hosp-btn"
              disabled={act.busy || factor >= 1.5}
              onClick={() => act.run(() => setWaitingFactor(token, h.id, step(0.1)), reload)}
            >
              적게 나와요 (늘리기)
            </button>
          </div>
        </div>
      )}
      {act.error && <div className="form-err">{act.error}</div>}
    </Section>
  )
}
