import Icon from '../../components/Icon'

export default function Intro() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
      <Icon name="help-ill" size={62} />
      <div>
        <h2 style={{ fontSize: 23, fontWeight: 900, lineHeight: 1.3 }}>가까운 학생이 도와드려요</h2>
        <p className="muted" style={{ fontSize: 16, fontWeight: 600 }}>
          어르신이 요청하면 운영자가 확인한 학생 봉사자가 찾아가요.
        </p>
      </div>
    </div>
  )
}
