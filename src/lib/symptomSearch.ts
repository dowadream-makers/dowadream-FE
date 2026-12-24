// 증상 이름으로 찾기: 병 이름·한자말("두통")로 넣어도 서버의 증상 문장("머리가 아파요")을 찾게 함.
// 진단이 아니라 같은 뜻의 말을 이어 주는 표. 증상 이름은 서버 symptom_rule.symptom과 똑같아야 한다.
const SAME: [words: string[], names: string[]][] = [
  [['감기', '독감'], ['기침·가래', '콧물·코막힘', '열·몸살', '목이 아파요', '재채기해요']],
  [['몸살', '오한', '발열'], ['열·몸살', '으슬으슬 추워요']],
  [['두통', '편두통'], ['머리가 아파요']],
  [['치통', '충치', '이빨', '치아'], ['이가 아파요', '이가 시려요', '잇몸이 붓고 피가 나요']],
  [['요통'], ['허리가 아파요']],
  [['복통', '배탈', '장염'], ['배가 아파요', '설사해요']],
  [['위염', '속쓰림', '체했', '체한'], ['속이 쓰려요', '소화가 안 돼요']],
  [['구토', '구역질', '메스꺼'], ['메스껍고 토해요']],
  [['인후통', '편도'], ['목이 아파요']],
  [['비염', '코막힘'], ['콧물·코막힘', '재채기해요']],
  [['현기증', '어지럼', '빈혈'], ['어지러워요']],
  [['불면', '수면'], ['잠을 못 자요']],
  [['건망증', '치매', '기억력'], ['자꾸 깜빡해요']],
  [['우울증'], ['기분이 우울해요']],
  [['관절염'], ['관절이 아파요', '무릎이 아파요', '관절이 부었어요']],
  [['백내장', '침침'], ['눈이 흐려요']],
  [['가려움', '습진'], ['피부가 가려워요', '발진이 생겼어요']],
  [['전립선', '오줌', '빈뇨'], ['소변이 자주 마려워요', '소변이 잘 안 나와요', '소변볼 때 아파요']],
  [['호흡곤란', '숨차', '숨이 차'], ['숨쉬기 힘들어요']],
]

/** 증상 칩이 없는 오래가는 병: 진료과로 바로 안내 */
const DEPT_ONLY: { words: string[]; name: string; dept: string; deptName: string }[] = [
  { words: ['혈압', '고혈압', '저혈압'], name: '혈압', dept: '01', deptName: '내과' },
  { words: ['당뇨', '혈당'], name: '당뇨', dept: '01', deptName: '내과' },
  { words: ['고지혈', '콜레스테롤'], name: '콜레스테롤', dept: '01', deptName: '내과' },
]

const hits = (q: string, words: string[]) => words.some((w) => q.includes(w) || (q.length >= 2 && w.startsWith(q)))

export function searchSymptoms<T extends { name: string }>(list: T[], input: string): T[] {
  const q = input.trim()
  if (!q) return []
  const same = SAME.filter(([words]) => hits(q, words)).flatMap(([, names]) => names)
  return list.filter((s) => s.name.includes(q) || same.includes(s.name))
}

export const searchDept = (input: string) => DEPT_ONLY.find((d) => hits(input.trim(), d.words))
