import { STATUS_NAMES, type HelpRequest } from '../../api/help'

export default function StatusPill({ r }: { r: HelpRequest }) {
  const cls = r.status === 'OPEN' ? 'b-mid' : r.status === 'CANCELED' ? 'b-none' : 'b-free'
  return <span className={`badge ${cls}`}>{STATUS_NAMES[r.status]}</span>
}
