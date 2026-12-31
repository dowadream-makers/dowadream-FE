export default function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="admin-stat">
      <div className="note">{label}</div>
      <b>{value}</b>
    </div>
  )
}
