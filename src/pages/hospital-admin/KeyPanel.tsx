import { useState } from 'react'
import { BASE_URL } from '../../api/client'

/** 새 장치 ID·키를 한 번만 보여 주고 보드 설정 방법 안내 */
export default function KeyPanel({ id, deviceKey, title, onDone }: { id: string; deviceKey: string; title: string; onDone: () => void }) {
  const url = `${BASE_URL}/api/devices/${id}/reports`
  return (
    <div className="hosp-key">
      <b style={{ fontSize: 18 }}>{title}</b>
      <p className="note" style={{ margin: '4px 0 10px' }}>
        아래 키는 <b>지금 한 번만</b> 보여요. 창을 닫기 전에 보드에 넣어 주세요.
      </p>
      <ol className="hosp-steps">
        <li>
          장치를 병원 Wi-Fi에 먼저 연결해요. 처음이면 휴대폰 Wi-Fi에서 <b>Dowadream-Setup</b>에 접속해 병원 Wi-Fi를 고르면 돼요.
        </li>
        <li>
          장치와 같은 Wi-Fi에 연결된 컴퓨터나 휴대폰으로 <b>http://dowadream.local/settings</b>를 열어요. 안 열리면 연결할 때 화면에 나온
          장치 주소 뒤에 <b>/settings</b>를 붙여 열어요.
        </li>
        <li>설정 화면의 서버 주소·장치 ID·장치 키 칸에 아래 값을 붙여 넣고 저장해요.</li>
      </ol>
      <CopyRow label="서버 주소" value={url} />
      <CopyRow label="장치 ID" value={id} />
      <CopyRow label="장치 키" value={deviceKey} />
      <button className="btn btn-teal hosp-btn" style={{ marginTop: 12 }} onClick={onDone}>
        다 넣었어요
      </button>
    </div>
  )
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="hosp-copy">
      <span className="note">{label}</span>
      <code>{value}</code>
      <button
        className="admin-link"
        onClick={() =>
          navigator.clipboard?.writeText(value).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? '복사됨' : '복사'}
      </button>
    </div>
  )
}
