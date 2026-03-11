import {Identifier, nanoid} from '../src/identifier'
import {describe, test, expect} from 'bun:test'

describe('Identifier.ascending', () => {
	test('returns 26-char string', () => {
		expect(Identifier.ascending()).toHaveLength(26)
	})

	test('generates unique IDs', () => {
		const ids = new Set(Array.from({length: 20}, () => Identifier.ascending()))
		expect(ids.size).toBe(20)
	})

	test('ascending IDs are time-ordered', () => {
		const a = Identifier.ascending()
		const b = Identifier.ascending()
		expect(b >= a).toBe(true)
	})
})

describe('Identifier.descending', () => {
	test('returns 26-char string', () => {
		expect(Identifier.descending()).toHaveLength(26)
	})

	test('descending IDs are reverse time-ordered', () => {
		const a = Identifier.descending()
		const b = Identifier.descending()
		expect(b <= a).toBe(true)
	})
})

describe('Identifier.create', () => {
	test('create(false) matches ascending format', () => {
		const id = Identifier.create(false)
		expect(id).toHaveLength(26)
	})

	test('create(true) matches descending format', () => {
		const id = Identifier.create(true)
		expect(id).toHaveLength(26)
	})

	test('ascending and descending differ for same timestamp', () => {
		const ts = Date.now()
		const asc = Identifier.create(false, ts)
		const desc = Identifier.create(true, ts)
		expect(asc).not.toBe(desc)
	})
})

describe('nanoid', () => {
	test('default length is 21', () => {
		expect(nanoid()).toHaveLength(21)
	})

	test('custom length works', () => {
		expect(nanoid(10)).toHaveLength(10)
	})

	test('only URL-safe characters', () => {
		const id = nanoid(100)
		expect(id).toMatch(/^[0-9A-Za-z\-_]+$/)
	})

	test('generates unique IDs', () => {
		const ids = new Set(Array.from({length: 50}, () => nanoid()))
		expect(ids.size).toBe(50)
	})
})
