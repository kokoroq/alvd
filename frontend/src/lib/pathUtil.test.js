import { describe, it, expect } from 'vitest'
import { splitPath, formatSize, hasExtension } from './pathUtil'
import { timeZone } from './validators'
import { WINDOWS_TIME_ZONES, formatOffset } from './timeZones'

describe('splitPath', () => {
    it('splits a drive path', () => {
        expect(splitPath('D:\\Hyper-V\\VHD')).toEqual([
            { name: 'D:\\', path: 'D:\\' },
            { name: 'Hyper-V', path: 'D:\\Hyper-V' },
            { name: 'VHD', path: 'D:\\Hyper-V\\VHD' },
        ])
        expect(splitPath('C:\\')).toEqual([{ name: 'C:\\', path: 'C:\\' }])
    })
    it('keeps the share of a UNC path as its root', () => {
        expect(splitPath('\\\\nas\\iso\\azl')).toEqual([
            { name: '\\\\nas\\iso\\', path: '\\\\nas\\iso\\' },
            { name: 'azl', path: '\\\\nas\\iso\\azl' },
        ])
    })
    it('returns nothing for the list of drives or a path without a root', () => {
        expect(splitPath('')).toEqual([])
        expect(splitPath('relative\\path')).toEqual([])
    })
})

describe('formatSize / hasExtension', () => {
    it('formats sizes', () => {
        expect(formatSize(0)).toBe('0 B')
        expect(formatSize(2048)).toBe('2.0 KB')
        expect(formatSize(5 * 1024 ** 3)).toBe('5.0 GB')
    })
    it('matches extensions case-insensitively', () => {
        expect(hasExtension('AZL.ISO', ['.iso'])).toBe(true)
        expect(hasExtension('a.txt', ['.iso'])).toBe(false)
        expect(hasExtension('a.txt', undefined)).toBe(true)
    })
})

describe('time zones', () => {
    const t = (k) => k
    it('accepts IDs, an empty value, and rejects anything that is not an ID', () => {
        for (const ok of ['', 'Tokyo Standard Time', 'UTC+12', 'Pacific Standard Time (Mexico)']) {
            expect(timeZone(t)(ok), ok).toBeNull()
        }
        for (const bad of ["a'; calc", '$(x)', '-x', '東京']) expect(timeZone(t)(bad), bad).toBe('common.timeZone')
    })
    it('every listed ID passes the validator (so the list and the Go rule agree)', () => {
        for (const [id] of WINDOWS_TIME_ZONES) expect(timeZone(t)(id), id).toBeNull()
        expect(WINDOWS_TIME_ZONES.find(([id]) => id === 'Tokyo Standard Time')[1]).toBe(540)
        expect(formatOffset(-570)).toBe('UTC-09:30')
    })
})
