import assert from 'node:assert/strict'
import { test } from 'node:test'
import { searchDept, searchSymptoms } from './symptomSearch.ts'

const list = ['머리가 아파요', '이가 아파요', '이가 시려요', '기침·가래', '열·몸살', '무릎이 아파요', '소변이 자주 마려워요'].map((name) => ({ name }))
const names = (q: string) => searchSymptoms(list, q).map((s) => s.name)

test('병 이름으로 넣어도 같은 뜻의 증상을 찾음', () => {
  assert.deepEqual(names('두통'), ['머리가 아파요'])
  assert.deepEqual(names('치통'), ['이가 아파요', '이가 시려요'])
  assert.deepEqual(names('감기'), ['기침·가래', '열·몸살'])
})

test('증상 문장에 있는 글자는 그대로 찾고, 없는 말은 못 찾음', () => {
  assert.deepEqual(names('무릎'), ['무릎이 아파요'])
  assert.deepEqual(names('소변'), ['소변이 자주 마려워요'])
  assert.deepEqual(names('자동차'), [])
  assert.deepEqual(names(' '), [])
})

test('혈압·당뇨는 진료과로 안내', () => {
  assert.equal(searchDept('고혈압')?.deptName, '내과')
  assert.equal(searchDept('당뇨')?.dept, '01')
  assert.equal(searchDept(''), undefined)
  assert.equal(searchDept('무릎'), undefined)
})
