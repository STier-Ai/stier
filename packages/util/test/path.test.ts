import {
	getFilename,
	getDirectory,
	getFileExtension,
	getFilenameTruncated,
	truncateMiddle,
} from '../src/path'
import {describe, test, expect} from 'bun:test'

describe('getFilename', () => {
	test('extracts filename from path', () => {
		expect(getFilename('/foo/bar/file.txt')).toBe('file.txt')
	})
	test('returns empty string for undefined', () => {
		expect(getFilename(undefined)).toBe('')
	})
	test('strips trailing slash', () => {
		expect(getFilename('/foo/bar/')).toBe('bar')
	})
})

describe('getDirectory', () => {
	test('extracts directory from path', () => {
		expect(getDirectory('/foo/bar/file.txt')).toBe('/foo/bar/')
	})
	test('returns empty string for undefined', () => {
		expect(getDirectory(undefined)).toBe('')
	})
})

describe('getFileExtension', () => {
	test('returns extension without dot', () => {
		expect(getFileExtension('file.txt')).toBe('txt')
	})
	test('returns empty string for undefined', () => {
		expect(getFileExtension(undefined)).toBe('')
	})
	test('works on path with directory', () => {
		expect(getFileExtension('/foo/bar/file.ts')).toBe('ts')
	})
})

describe('getFilenameTruncated', () => {
	test('returns unchanged if within maxLength', () => {
		expect(getFilenameTruncated('/foo/short.ts', 20)).toBe('short.ts')
	})
	test('truncates with ellipsis preserving extension', () => {
		const result = getFilenameTruncated('/foo/averylongfilename.txt', 15)
		expect(result.length).toBeLessThanOrEqual(15)
		expect(result).toContain('.txt')
		expect(result).toContain('…')
	})
})

describe('truncateMiddle', () => {
	test('returns unchanged if within maxLength', () => {
		expect(truncateMiddle('short', 20)).toBe('short')
	})
	test('truncates long text with ellipsis in result', () => {
		const result = truncateMiddle('abcdefghijklmnopqrstuvwxyz', 10)
		expect(result.length).toBeLessThanOrEqual(10)
		expect(result).toContain('…')
	})
})
