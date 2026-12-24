import { REGIONS, useRegion } from '../lib/storage'
import Icon from './Icon'
import { Sheet } from './Overlay'

/** 02 지역 변경 */
export default function RegionSheet({ onClose }: { onClose: () => void }) {
  const [region, setRegion] = useRegion()

  const choose = (r: string) => {
    setRegion(r)
    onClose()
  }

  return (
    <Sheet title="지역 변경" onClose={onClose}>
      <div className="tip" style={{ margin: '4px 0 10px' }}>
        <Icon name="s-info" size={22} style={{ flex: 'none' }} />
        <span>지금은 노원구 병원만 찾을 수 있어요.</span>
      </div>
      {REGIONS.map((r) => (
        <button key={r} className="row" aria-pressed={r === region} onClick={() => choose(r)}>
          <span className={`radio${r === region ? ' on' : ''}`} />
          <span className="t">{r}</span>
        </button>
      ))}
    </Sheet>
  )
}
