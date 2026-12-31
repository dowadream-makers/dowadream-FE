// 브라우저에 저장한 목록 읽기 (npm test = node --test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseList } from './storage.ts'

const isNumber = (v: unknown): v is number => typeof v === 'number'

test('저장한 목록 읽기: 정상 값과 빈 값', () => {
  assert.deepEqual(parseList('[1,2]', isNumber), [1, 2])
  assert.deepEqual(parseList(null, isNumber), [])
})

test('깨진 값이 저장돼 있어도 화면이 멈추지 않게 빈 목록', () => {
  for (const raw of ['[1,', 'null', '{}', '3']) assert.deepEqual(parseList(raw, isNumber), [], raw)
})

test('종류가 다른 항목만 버림', () => {
  assert.deepEqual(parseList('[1,"2",null,3]', isNumber), [1, 3])
})
