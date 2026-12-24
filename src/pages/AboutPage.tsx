import { useHospitalDataDates } from '../api/hospitals'
import { AppBar, FontButton, Screen } from '../components/Screen'

/** 서비스 안내: 약관·개인정보 안내(/terms)와 같은 모양(전체 화면 + 카드)으로 보여 줌 */
const dateText = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

const HOSPITAL_INFO = '2. 병원 정보'
const SECTIONS = [
  {
    h: '1. 도와드림이 하는 일',
    body: [
      '도와드림은 증상에 맞는 진료과와 가까운 병원을 알려 드려요. 병을 진단하지는 않아요.',
      '가기 전에 꼭 병원에 전화로 물어보세요.',
    ],
  },
  {
    h: HOSPITAL_INFO,
    body: [
      '병원 정보는 건강보험심사평가원·국립중앙의료원 자료예요. 새 자료가 있는지 매일 확인해요.',
      '시연용 가상 병원은 병원 정보 화면에 따로 적혀 있어요.',
    ],
  },
  {
    h: '3. 대기 인원',
    body: [
      '대기 인원은 병원에 둔 장치나 병원 직원이 알려 준 값이에요. 값이 없는 병원은 대기 칸을 비워 둬요.',
      '참고로 전국 외래 평균 대기는 약 17분이에요(2024 의료서비스 경험조사).',
    ],
  },
  {
    h: '4. 위험할 때',
    body: ['위험한 증상은 119에 연락하세요.'],
  },
]

export default function AboutPage() {
  const { data: dates } = useHospitalDataDates()
  return (
    <Screen>
      <AppBar title="서비스 안내" back right={<FontButton />} />
      <div className="content">
        <section className="card terms-doc">
          <h2>시연 데이터와 의료 안내 범위</h2>
          {SECTIONS.map((s) => (
            <div key={s.h}>
              <h3>{s.h}</h3>
              {s.body.map((b) => (
                <p key={b}>{b}</p>
              ))}
              {s.h === HOSPITAL_INFO && dates?.basis && (
                <p>
                  <b>마지막으로 받은 날</b>
                  <br />
                  병원 이름·주소·의사 수: {dateText(dates.basis)}
                  {dates.hours && (
                    <>
                      <br />
                      진료 시간: {dateText(dates.hours)}
                    </>
                  )}
                </p>
              )}
            </div>
          ))}
        </section>
      </div>
    </Screen>
  )
}
