import { expect, test } from 'bun:test'
import { leavesOf, operandsOf } from '../src/recombine.js'

test('recombine keeps bracket angle notes attached to ⿿ and excludes them from leavesOf', () => {
  expect(leavesOf('⿿[90]山')).toEqual(['山'])
  expect(leavesOf('⿰亻⿿[-45]山')).toEqual(['亻', '山'])
  expect(operandsOf('⿰亻⿿[90]山')).toEqual(['亻', '⿿[90]山'])
})
