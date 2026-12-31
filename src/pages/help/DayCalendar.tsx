import { useState } from 'react'
import Icon from '../../components/Icon'

/** 고를 수 있는 가장 먼 날(며칠 뒤). 서버는 30일 안만 받음(HelpService.MAX_AHEAD) */
const MAX_DAY = 29

/** 만날 날 달력 (12/18 QA: 목록에 없는 날도 고르게). 오늘부터 MAX_DAY일 뒤까지만 누를 수 있음. day는 오늘부터 며칠 뒤, 아직 안 골랐으면 null */
export default function DayCalendar({ now, day, onPick }: { now: number; day: number | null; onPick: (day: number) => void }) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const lastDay = new Date(today)
  lastDay.setDate(lastDay.getDate() + MAX_DAY)
  const picked = new Date(today)
  picked.setDate(picked.getDate() + (day ?? 0))
  // 처음엔 고른 날이 있는 달을 보여 줌
  const [month, setMonth] = useState(() => new Date(picked.getFullYear(), picked.getMonth(), 1))
  const isFirst = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()
  const isLast = month.getFullYear() === lastDay.getFullYear() && month.getMonth() === lastDay.getMonth()
  const move = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  const blanks = month.getDay() // 1일 앞 빈칸(일요일 시작)
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offsetOf = (date: number) =>
    Math.round((new Date(month.getFullYear(), month.getMonth(), date).getTime() - today.getTime()) / 86_400_000)

  return (
    <div className="help-cal">
      <div className="help-cal-top">
        <button onClick={() => move(-1)} disabled={isFirst} aria-label="지난 달">
          <Icon name="back" size={26} />
        </button>
        <b>
          {month.getFullYear()}년 {month.getMonth() + 1}월
        </b>
        <button onClick={() => move(1)} disabled={isLast} aria-label="다음 달">
          <Icon name="next" size={26} />
        </button>
      </div>
      <div className="help-cal-grid" role="grid">
        {'일월화수목금토'.split('').map((w, i) => (
          <span key={w} className={`help-cal-w${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}`}>
            {w}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = i + 1
          const off = offsetOf(date)
          const wd = (blanks + i) % 7
          const can = off >= 0 && off <= MAX_DAY
          return (
            <button
              key={date}
              className={`help-cal-d${wd === 0 ? ' sun' : wd === 6 ? ' sat' : ''}${off === day ? ' on' : ''}${off === 0 ? ' today' : ''}`}
              disabled={!can}
              aria-pressed={off === day}
              aria-label={`${month.getMonth() + 1}월 ${date}일 ${'일월화수목금토'[wd]}요일${off === 0 ? ' 오늘' : ''}`}
              onClick={() => onPick(off)}
            >
              {date}
              {off === 0 && <small>오늘</small>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
