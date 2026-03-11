import {describe, test, expect} from 'bun:test'
import {Slug} from '../src/slug'

describe('Slug.create', () => {
	test('returns a word-word format', () => {
		const slug = Slug.create()
		expect(slug).toMatch(/^[a-z]+-[a-z]+$/)
	})

	test('slug is non-empty', () => {
		expect(Slug.create().length).toBeGreaterThan(0)
	})

	test('generates varied slugs', () => {
		const slugs = new Set(Array.from({length: 50}, () => Slug.create()))
		expect(slugs.size).toBeGreaterThan(1)
	})
})
