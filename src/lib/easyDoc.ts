// 문서 쉽게 보기: 사진에서 읽은 글자를 휴대폰 안에서 규칙으로 정리한다 (AI 없음, 서버로 안 보냄).
// 문서에 적힌 것만 다시 보여 주고, 뜻을 짐작해 새로 지어내지 않는다.

/** 어려운 말 → 쉬운 뜻. 3글자 이상은 어디서든, 2글자는 낱말 첫머리에서만 찾음 (다른 낱말 속 우연한 일치 방지) */
export const GLOSSARY: Record<string, string> = {
  // 우편·행정
  귀하: '받는 분',
  통보: '알림',
  고지: '알림',
  수령: '받음',
  교부: '내어 줌',
  발급: '만들어 줌',
  지참: '가져옴',
  제출: '냄',
  구비서류: '챙길 서류',
  첨부: '함께 붙임',
  별첨: '따로 붙인 것',
  기한: '마감 날짜',
  기일: '정해진 날',
  납부: '돈을 냄',
  납입: '돈을 냄',
  체납: '낼 돈을 못 냄',
  미납: '아직 안 냄',
  연체: '마감이 지나 늦어짐',
  가산금: '늦게 내서 더 붙는 돈',
  가산세: '늦게 내서 더 붙는 세금',
  과태료: '규칙을 어겨 내는 돈',
  감면: '깎아 줌',
  면제: '안 해도 됨',
  환급: '돌려줌',
  공제: '빼 줌',
  부과: '내라고 매김',
  청구: '달라고 요청함',
  수납: '돈을 받음',
  본인부담금: '내가 내는 돈',
  본인부담: '내가 냄',
  자부담: '내가 냄',
  경과: '지남',
  도래: '다가옴',
  익일: '다음 날',
  전일: '전날',
  당일: '그날',
  금일: '오늘',
  명일: '내일',
  상기: '위에 적은',
  소정의: '정해진',
  해당자: '대상인 사람',
  대상자: '대상인 사람',
  신청: '해 달라고 요청함',
  접수: '신청을 받음',
  열람: '살펴봄',
  문의: '물어보기',
  유선: '전화',
  내방: '직접 찾아옴',
  내원: '병원에 옴',
  위임장: '대신 맡기는 서류',
  대리인: '대신 하는 사람',
  신분증: '주민등록증·운전면허증 같은 나를 보여 주는 카드',
  수급자: '지원을 받는 사람',
  정정: '틀린 것을 고침',
  갱신: '새로 다시 함',
  만료: '기간이 끝남',
  유효기간: '쓸 수 있는 기간',
  의거: '따라서',
  준수: '지킴',
  엄수: '꼭 지킴',
  불이익: '손해',
  소급: '지난 날까지 거슬러 적용함',
  일시불: '한 번에 다 냄',
  자동이체: '통장에서 저절로 빠져나감',
  계좌: '통장',
  입금: '통장에 돈을 넣음',
  송금: '돈을 보냄',
  이체: '돈을 옮김',
  // 병원·약
  공복: '빈속, 아무것도 안 먹은 상태',
  금식: '아무것도 먹지 않음',
  혈당: '피 속 당 수치',
  혈압: '피가 혈관을 미는 힘',
  수치: '재어 본 숫자',
  기준치: '정상으로 보는 기준 숫자',
  초과: '넘음',
  미만: '보다 적음',
  재검사: '다시 하는 검사',
  정밀검사: '더 자세한 검사',
  추적검사: '나중에 다시 하는 검사',
  판정: '결과를 정함',
  소견: '의사 의견',
  유소견: '이상이 보임',
  진단: '병을 알아냄',
  처방전: '약국에 내는 약 종이',
  처방: '의사가 약을 정함',
  조제: '약을 지어 줌',
  복용: '약을 먹음',
  투약: '약을 줌',
  용법: '먹는 방법',
  용량: '먹는 양',
  식후: '밥 먹은 뒤',
  식전: '밥 먹기 전',
  식간: '밥과 밥 사이',
  취침: '잠자리에 듦',
  부작용: '약 때문에 생기는 나쁜 증상',
  경구: '입으로 먹음',
  도포: '바름',
  점안: '눈에 넣음',
  내복약: '먹는 약',
  외용제: '바르거나 붙이는 약',
  외래: '입원하지 않고 다니는 진료',
  수진자: '진료 받는 사람',
  피보험자: '보험 혜택을 받는 사람',
  피부양자: '가족 보험에 함께 올라간 사람',
  비급여: '건강보험이 안 돼 내가 다 내는 비용',
  요양기관: '병원·약국',
  의료기관: '병원',
  문진표: '건강 상태를 적는 질문지',
  접종: '주사를 맞음',
  내시경: '몸 안을 카메라로 보는 검사',
  조영제: '검사 사진이 잘 보이게 넣는 약',
  동의서: '해도 된다고 서명하는 종이',
  시술: '수술보다 작은 치료',
  경과관찰: '지켜보며 살핌',
  질환: '병',
  만성: '오래가는',
  급성: '갑자기 생긴',
  이상지질혈증: '피에 기름(콜레스테롤)이 많은 병',
  골다공증: '뼈가 약해지는 병',
}

const TERMS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length)
const TERM_RE = new RegExp(TERMS.join('|'), 'g')
const WORD_START = /[\s(（[「"'·,:;/]|^/

export type Segment = { text: string; term?: string; meaning?: string }

/** 한 문장을 [보통 글, 어려운 말(뜻)] 조각으로 나눔. seen에 있는 말은 다시 풀지 않음 */
export function glossSentence(sentence: string, seen: Set<string>): Segment[] {
  const out: Segment[] = []
  let last = 0
  for (const m of sentence.matchAll(TERM_RE)) {
    const term = m[0]
    const at = m.index ?? 0
    if (term.length < 3 && !WORD_START.test(sentence.slice(Math.max(0, at - 1), at))) continue
    if (seen.has(term)) continue
    seen.add(term)
    if (at > last) out.push({ text: sentence.slice(last, at) })
    out.push({ text: term, term, meaning: GLOSSARY[term] })
    last = at + term.length
  }
  if (last < sentence.length) out.push({ text: sentence.slice(last) })
  return out
}

// ---------- 줄 정리 ----------

/** 사진에서 읽은 줄들을 문장으로 다시 잇고 나눈다. "항목: 값" 줄은 따로 둔다 */
export function toSentences(raw: string): string[] {
  const paragraphs = raw
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean))
  const result: string[] = []
  for (const lines of paragraphs) {
    // 줄 끝까지 꽉 찬 줄만 다음 줄과 이어진 문장으로 봄. 짧은 줄은 제목·항목이라 따로 둠
    const full = Math.max(...lines.map((l) => l.length)) * 0.7
    let buf = ''
    for (const line of lines) {
      if (!buf) buf = line
      // 줄바꿈으로 끊긴 낱말 끝("바랍니" + "다.")은 띄우지 않고 붙임
      else buf += /^[가-힣]{1,2}[.!?]?$/.test(line) ? line : ` ${line}`
      const ended = /[.!?]$/.test(line) || line.length < full || /^[^\s]{1,12}\s*[:：]/.test(line)
      if (ended) {
        result.push(buf)
        buf = ''
      }
    }
    if (buf) result.push(buf)
  }
  return result
    .flatMap((p) => p.split(/(?<=[다요까][.!?]|[!?])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
}

// ---------- 쉬운 말투 ----------

function hasBatchim(ch: string) {
  const code = ch.charCodeAt(0) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 !== 0
}

/** 딱딱한 끝말을 해요체로. 뜻은 바꾸지 않는 정해진 규칙만 씀 */
export function softenEndings(s: string): string {
  return s
    .replace(/하여\s*주시기\s*바랍니다/g, '해 주세요')
    .replace(/(\S*?)하시기\s*바랍니다/g, '$1하세요')
    .replace(/(\S*?)시기\s*바랍니다/g, '$1세요')
    .replace(/하십시오/g, '하세요')
    .replace(/십시오/g, '세요')
    .replace(/하여야\s*합니다/g, '해야 해요')
    .replace(/하여야/g, '해야')
    .replace(/하여/g, '해서')
    .replace(/되었습니다/g, '되었어요')
    .replace(/있습니다/g, '있어요')
    .replace(/없습니다/g, '없어요')
    .replace(/드립니다/g, '드려요')
    .replace(/됩니다/g, '돼요')
    .replace(/합니다/g, '해요')
    .replace(/([가-힣])입니다/g, (_, c: string) => c + (hasBatchim(c) ? '이에요' : '예요'))
}

/** "21시" → "밤 9시", "14:30" → "오후 2시 30분" (이미 오전/오후가 붙은 것은 그대로) */
export function easyTime(h: number, m = 0): string {
  const part = h < 6 ? '새벽' : h < 12 ? '오전' : h === 12 ? '낮' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${part} ${h12}시${m ? ` ${m}분` : ''}`
}

function softenTimes(s: string): string {
  return s
    .replace(/(?:(오전|오후|새벽|저녁|밤|낮)\s*)?(?<!\d)([01]?\d|2[0-3]):([0-5]\d)/g, (all, pre, h, m) => (pre ? all : easyTime(+h, +m)))
    .replace(/(?:(오전|오후|새벽|저녁|밤|낮)\s*)?(?<!\d)(1[3-9]|2[0-3])시/g, (all, pre, h) => (pre ? all : easyTime(+h)))
}

export function easySentence(s: string, today = new Date()): string {
  return softenTimes(softenDates(softenEndings(s), today))
}

// ---------- 꼭 볼 것 찾기 ----------

export type DateItem = { date: Date; end?: Date; line: string }
export type Found = { value: string; line: string }

const WEEK = '일월화수목금토'

function makeDate(y: number | undefined, m: number, d: number, today: Date): Date | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  let year = y ?? today.getFullYear()
  if (year < 100) year += 2000
  const dt = new Date(year, m - 1, d)
  if (dt.getMonth() !== m - 1) return null
  // 연도가 없고 두 달 넘게 지난 날짜면 내년 날짜로 봄
  if (y === undefined && today.getTime() - dt.getTime() > 60 * 864e5) dt.setFullYear(year + 1)
  return dt
}

const DATE_RE =
  /(?<![\d-])(?:(\d{4})\s*[.\-/년]\s*)?(\d{1,2})\s*([.\-/월])\s*(\d{1,2})(?!\d)(\s*일|\.)?(?:\s*(?:\(([월화수목금토일])\)|([월화수목금토일])요일))?/g

type DateMatch = { index: number; text: string; date: Date }

/** 한 줄에서 날짜 찾기. 연도가 없으면 "12월 15일"이나 "12. 15." 꼴만 날짜로 봄 (1.5 같은 숫자 제외) */
function matchDates(line: string, today: Date): DateMatch[] {
  const out: DateMatch[] = []
  for (const m of line.matchAll(DATE_RE)) {
    const [text, y, mo, sep, d, tail] = m
    if (!y && sep !== '월' && !(sep === '.' && tail === '.')) continue
    if (sep === '월' && !tail?.includes('일')) continue
    const date = makeDate(y ? +y : undefined, +mo, +d, today)
    if (date) out.push({ index: m.index ?? 0, text, date })
  }
  return out
}

export function findDates(lines: string[], today: Date): DateItem[] {
  const items: DateItem[] = []
  for (const line of lines) {
    const ds = matchDates(line, today).map((m) => m.date)
    if (!ds.length) continue
    const range = ds.length >= 2 && /~|∼|〜|부터/.test(line)
    items.push(range ? { date: ds[0], end: ds[1], line } : { date: ds[0], line })
  }
  return items
}

/** 문장 속 "2026. 12. 15.(화)" → "12월 15일 화요일" */
function softenDates(s: string, today: Date): string {
  let out = ''
  let last = 0
  for (const m of matchDates(s, today)) {
    out += s.slice(last, m.index) + formatDate(m.date)
    last = m.index + m.text.length
  }
  return out + s.slice(last)
}

export function formatDate(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`
}

/** 마감까지 남은 날 */
export function dDay(d: Date, today: Date): string {
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const days = Math.round((d.getTime() - a) / 864e5)
  if (days === 0) return '오늘'
  if (days === 1) return '내일'
  if (days > 0) return `${days}일 남았어요`
  return '지난 날짜예요'
}

const PHONE_RE = /(?<!\d)(0\d{1,2}[-) .]\s?\d{3,4}[- .]\d{4}|1[5-9]\d{2}-\d{4}|01[016789]-?\d{3,4}-?\d{4})(?!\d)/g

export function findPhones(lines: string[]): Found[] {
  const seen = new Set<string>()
  const out: Found[] = []
  for (const line of lines) {
    for (const m of line.matchAll(PHONE_RE)) {
      const v = m[0].replace(/[) .]\s?/g, '-')
      if (seen.has(v)) continue
      seen.add(v)
      out.push({ value: v, line })
    }
  }
  return out
}

const MONEY_RE = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g

/** 13500 → "1만 3,500원" */
export function easyMoney(n: number): string {
  const man = Math.floor(n / 10000)
  const rest = n % 10000
  if (!man) return `${rest.toLocaleString('ko-KR')}원`
  return `${man.toLocaleString('ko-KR')}만${rest ? ` ${rest.toLocaleString('ko-KR')}` : ''}원`
}

export function findMoney(lines: string[]): Found[] {
  const out: Found[] = []
  for (const line of lines) {
    for (const m of line.matchAll(MONEY_RE)) {
      const n = Number(m[1].replace(/,/g, ''))
      if (n >= 100) out.push({ value: easyMoney(n), line })
    }
  }
  return out
}

/** 문서가 시키는 일·하지 말라는 일 */
const TODO_RE = /바랍니다|하십시오|십시오|하세요|주세요|주시기|반드시|꼭\s|필수|지참|금식|금지|마십시오|마세요|하여야|해야|까지\s*(?:제출|납부|신청|방문|내원)|않도록/

export function findTodos(sentences: string[]): string[] {
  return sentences.filter((s) => TODO_RE.test(s))
}

// ---------- 어떤 문서인지 ----------

const KINDS: { name: string; hint: string; words: string[] }[] = [
  { name: '건강검진 안내', hint: '검사 날짜와 검사 전에 지킬 일을 확인하세요.', words: ['검진', '재검사', '공복', '금식', '검사'] },
  { name: '처방전·약 안내', hint: '약 먹는 때와 양을 확인하세요.', words: ['처방', '복용', '조제', '식후', '식전', '1일', '약국', '투약'] },
  { name: '진료비 영수증', hint: '낸 돈과 병원 이름을 확인하세요.', words: ['영수증', '진료비', '본인부담', '수납', '급여', '공단부담'] },
  { name: '요금 고지서', hint: '내야 할 돈과 마감 날짜를 확인하세요.', words: ['고지서', '납부', '청구', '요금', '미납', '연체', '보험료', '납기'] },
  { name: '병원 예약 안내', hint: '예약 날짜·시간과 장소를 확인하세요.', words: ['예약', '진료일', '내원', '접수'] },
  { name: '동의서', hint: '서명하기 전에 무엇에 동의하는지 꼭 물어보세요.', words: ['동의서', '동의합니다', '서명', '시술', '마취'] },
  { name: '복지·지원 안내', hint: '신청 기간과 가져갈 서류를 확인하세요.', words: ['기초연금', '수급', '지원', '복지', '바우처', '신청'] },
]

export function guessKind(text: string): { name: string; hint: string } | null {
  let best: (typeof KINDS)[number] | null = null
  let bestScore = 1 // 두 낱말 이상 나와야 짐작함
  for (const k of KINDS) {
    const score = k.words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0)
    if (score > bestScore) {
      best = k
      bestScore = score
    }
  }
  return best && { name: best.name, hint: best.hint }
}

/** 돈을 보내라거나 비밀번호를 묻는 글: 사기일 수 있으니 확인 안내 */
export function looksRisky(text: string): boolean {
  return /계좌|입금|송금|이체|비밀번호|인증번호|카드\s*번호/.test(text)
}

// ---------- 한 번에 ----------

export type EasyDoc = {
  kind: { name: string; hint: string } | null
  dates: DateItem[]
  money: Found[]
  phones: Found[]
  todos: Segment[][]
  sentences: Segment[][]
  terms: { term: string; meaning: string }[]
  risky: boolean
  plain: string // 소리로 읽을 쉬운 글
}

export function analyze(raw: string, today = new Date()): EasyDoc {
  const sentences = toSentences(raw)
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean)
  const easy = sentences.map((s) => easySentence(s, today))
  const seen = new Set<string>()
  const glossed = easy.map((s) => glossSentence(s, seen))
  const todoSeen = new Set<string>()
  const todos = findTodos(sentences).map((s) => glossSentence(easySentence(s, today), todoSeen))
  const terms = [...seen].map((term) => ({ term, meaning: GLOSSARY[term] }))
  return {
    kind: guessKind(raw),
    dates: findDates(lines, today),
    money: findMoney(lines),
    phones: findPhones(lines),
    todos,
    sentences: glossed,
    terms,
    risky: looksRisky(raw),
    plain: glossed.map((segs) => segs.map((g) => (g.meaning ? `${g.text}(${g.meaning})` : g.text)).join('')).join('\n'),
  }
}
