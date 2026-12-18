// 병원 기록으로 한 분 진료 시간 계산 (npm test = node --test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeFromRows, fromDaily, guessColumns, parseTime } from './consultCalc.ts'

test('시각 읽기: 문자열·엑셀 일련번호·날짜+시각·오후', () => {
  assert.equal(parseTime('09:30'), 570)
  assert.equal(parseTime('9:30:59'), 570)
  assert.equal(parseTime(0.375), 540)
  assert.equal(parseTime(46327.5), 720) // 날짜+시각 일련번호
  assert.equal(parseTime('2026-11-01 09:30'), 570)
  assert.equal(parseTime('오후 2:10'), 850)
  assert.equal(parseTime(''), null)
  assert.equal(parseTime('메모'), null)
})

test('칸 이름으로 미리 고르기', () => {
  assert.deepEqual(guessColumns(['진료일자', '환자번호', '접수시각', '진료시작', '진료종료']), { date: 0, reception: 2, start: 3, end: 4 })
  assert.deepEqual(guessColumns(['이름', '호출시간']), { start: 1 })
})

test('시작·끝이 있으면 환자별 진료 시간 평균', () => {
  const rows = [
    ['2026-11-01', '09:00', '09:06'],
    ['2026-11-01', '09:10', '09:18'],
  ]
  const r = computeFromRows(rows, { date: 0, start: 1, end: 2 }, 1)
  assert.equal(r.avgConsultMin, 7)
  assert.equal(r.count, 2)
  assert.equal(r.from, '2026-11-01')
})

test('시작만 있으면 날짜별 (마지막−첫 시작) × 의사 수 ÷ (환자 수 − 1)', () => {
  const rows = [
    ['2026-11-01', '09:00'],
    ['2026-11-01', '09:10'],
    ['2026-11-01', '09:20'],
    ['2026-11-02', '10:00'],
    ['2026-11-02', '10:06'],
  ]
  // 11/1: 20분 ÷ 2 = 10, 11/2: 6 ÷ 1 = 6 → 합 26분 ÷ 3 간격 ≈ 8.7, 의사 2명이면 17.3
  assert.equal(computeFromRows(rows, { date: 0, start: 1 }, 1).avgConsultMin, 8.7)
  assert.equal(computeFromRows(rows, { date: 0, start: 1 }, 2).avgConsultMin, 17.3)
  const r = computeFromRows(rows, { date: 0, start: 1 }, 1)
  assert.equal(r.from, '2026-11-01')
  assert.equal(r.to, '2026-11-02')
})

test('접수 시각이 있으면 실제 평균 대기시간도', () => {
  const rows = [
    ['09:00', '09:20', '09:25'],
    ['09:05', '09:35', '09:40'],
  ]
  assert.equal(computeFromRows(rows, { reception: 0, start: 1, end: 2 }, 1).actualWaitMin, 25)
})

test('0분 이하·3시간 넘는 줄·못 읽은 줄은 빼고 센다', () => {
  const rows = [
    ['09:00', '09:06'],
    ['09:10', '09:10'],
    ['09:20', '12:40'],
    ['?', '09:30'],
    ['09:40', '09:48'],
  ]
  const r = computeFromRows(rows, { start: 0, end: 1 }, 1)
  assert.equal(r.avgConsultMin, 7)
  assert.equal(r.count, 2)
  assert.equal(r.skipped, 3)
})

test('하루 기록: 80명, 8시간, 의사 1명 → 6분', () => {
  assert.equal(fromDaily(80, 480, 1), 6)
  assert.equal(fromDaily(80, 480, 2), 12)
})
