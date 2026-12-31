import { useState } from 'react'
import { saveHelpProfile, SCHOOL_LEVELS, type HelpRole, type SchoolLevel } from '../../api/help'
import Icon from '../../components/Icon'
import { useAction } from '../../lib/useAction'
import Intro from './Intro'

export default function RoleChoose({
  token,
  current,
  initial,
  onDone,
}: {
  token: string
  /** 처음 골라 둘 역할. 바꾸러 왔으면 바꾸려는 쪽 */
  initial: HelpRole | null
  current: { role: HelpRole | null; schoolName: string | null; schoolLevel: SchoolLevel | null }
  onDone: () => void
}) {
  const [role, setRole] = useState<HelpRole | null>(initial)
  const [schoolName, setSchoolName] = useState(current.schoolName ?? '')
  const [level, setLevel] = useState<SchoolLevel>(current.schoolLevel ?? 'UNIV')
  const { busy, error, run } = useAction()

  const save = () => {
    if (!role) return
    void run(
      () => saveHelpProfile(token, role === 'STUDENT' ? { role, schoolName: schoolName.trim(), schoolLevel: level } : { role }),
      onDone,
    )
  }

  return (
    <>
      <Intro />
      <h3 className="sec-h">어떻게 쓰실 건가요?</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button className={`help-role${role === 'ELDER' ? ' on' : ''}`} onClick={() => setRole('ELDER')} aria-pressed={role === 'ELDER'}>
          <Icon name="person" size={36} />
          <span>
            <b>도움이 필요해요</b>
            <small>어르신 · 보호자</small>
          </span>
        </button>
        <button
          className={`help-role${role === 'STUDENT' ? ' on' : ''}`}
          onClick={() => setRole('STUDENT')}
          aria-pressed={role === 'STUDENT'}
        >
          <Icon name="hands" size={36} />
          <span>
            <b>학생 봉사자예요</b>
            <small>중·고등학생 봉사시간, 대학생 비교과</small>
          </span>
        </button>
      </div>
      {role === 'STUDENT' && (
        <div className="card" style={{ marginTop: 14 }}>
          <label className="form-label" htmlFor="school">
            학교 이름
          </label>
          <div className="field">
            <input
              id="school"
              value={schoolName}
              maxLength={40}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="예) 인덕대학교"
            />
          </div>
          <div className="form-label" style={{ marginTop: 14 }}>
            학교 급
          </div>
          <div className="seg help-seg3">
            {(Object.keys(SCHOOL_LEVELS) as SchoolLevel[]).map((l) => (
              <button key={l} className={level === l ? 'on' : ''} onClick={() => setLevel(l)} aria-pressed={level === l}>
                {SCHOOL_LEVELS[l]}
              </button>
            ))}
          </div>
          <p className="form-hint">운영자가 확인한 뒤에 도울 수 있어요. 학교를 바꾸면 다시 확인해요.</p>
        </div>
      )}
      {error && <div className="form-err" role="alert">{error}</div>}
      <button
        className="btn btn-pink"
        style={{ marginTop: 16 }}
        disabled={!role || busy || (role === 'STUDENT' && !schoolName.trim())}
        onClick={save}
      >
        {busy ? '저장하는 중…' : '시작하기'}
      </button>
    </>
  )
}
