import type { ReactNode } from 'react'
import type { HospitalPageData } from '../../api/admin'
import type { OnError } from '../admin/adminSession'

export type CardProps = {
  token: string
  data: HospitalPageData
  onError: OnError
  reload: () => void
}

export default function Section({ num, title, children }: { num: string; title: string; children: ReactNode }) {
  return (
    <section className="card hosp-card">
      <h2 className="hosp-h">
        <span className="hosp-num">{num}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}
