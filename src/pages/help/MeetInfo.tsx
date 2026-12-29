import { meetText, type HelpRequest } from '../../api/help'
import Icon from '../../components/Icon'

/** 요청 카드의 만날 때와 곳 */
export default function MeetInfo({ r }: { r: HelpRequest }) {
  return (
    <>
      <p className="help-when">{meetText(r.meetAt)}</p>
      <p className="help-where">
        <Icon name="pin" size={18} style={{ color: 'var(--pink)', flex: 'none' }} /> {r.place}
      </p>
    </>
  )
}
