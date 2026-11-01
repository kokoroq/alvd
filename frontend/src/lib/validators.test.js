import { describe, it, expect } from 'vitest'
import { computerName, adminPassword, sameAs, ipv4Address, ntpServers, positiveInteger } from './validators'

const t = (key) => key

describe('computerName', () => {
    it('accepts NetBIOS names', () => {
        for (const name of ['AL-Node1', 'a', 'NODE01', 'abcdefghijklmno']) expect(computerName(t)(name)).toBeNull()
    })
    it('rejects invalid names', () => {
        for (const name of ['', '-node', 'node-', 'abcdefghijklmnop', '12345', 'no de', 'node_1', 'ノード', 'a.b']) {
            expect(computerName(t)(name), name).not.toBeNull()
        }
    })
})

describe('adminPassword', () => {
    const bad = 'common.passwordComplexity'

    it('accepts 14+ characters with upper, lower, digit and special character', () => {
        expect(adminPassword(t)('ro0t$MCSEN2026')).toBeNull() // exactly 14 characters
        expect(adminPassword(t)('Adm1n!Passw0rd#2026')).toBeNull()
        expect(adminPassword(t)('Abcdefghijkl1!')).toBeNull()
    })

    it('rejects a password shorter than 14 characters', () => {
        expect(adminPassword(t)('Abcdefghijk1!')).toBe(bad) // 13 characters
        expect(adminPassword(t)('Abcdef1!')).toBe(bad)
    })

    it('rejects a password that lacks one of the four character kinds', () => {
        expect(adminPassword(t)('abcdefghijkl1!')).toBe(bad) // no upper case
        expect(adminPassword(t)('ABCDEFGHIJKL1!')).toBe(bad) // no lower case
        expect(adminPassword(t)('Abcdefghijklm!')).toBe(bad) // no digit
        expect(adminPassword(t)('Abcdefghijklm1')).toBe(bad) // no special character
    })

    it('counts every ASCII symbol as a special character, but not letters of other scripts', () => {
        for (const ch of '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~') {
            expect(adminPassword(t)(`Abcdefghijkl1${ch}`), ch).toBeNull()
        }
        expect(adminPassword(t)('Abcdefghijkl1あ')).toBe(bad)
    })

    it('counts characters, not UTF-16 units', () => {
        expect(adminPassword(t)('Abcd1!' + '😀'.repeat(6))).toBe(bad) // 12 characters (18 UTF-16 units)
        expect(adminPassword(t)('Abcd1!' + '😀'.repeat(8))).toBeNull() // 14 characters
    })

    it('requires a value', () => {
        expect(adminPassword(t)('')).toBe('common.required')
        expect(adminPassword(t)('   ')).toBe('common.required')
    })
})

describe('sameAs', () => {
    it('compares with another field', () => {
        const v = sameAs(t, 'adminPassword')
        expect(v('x', { adminPassword: 'x' })).toBeNull()
        expect(v('x', { adminPassword: 'y' })).toBe('common.passwordMismatch')
    })
})

describe('shared validators (unchanged behaviour)', () => {
    it('ipv4Address / positiveInteger / ntpServers', () => {
        expect(ipv4Address(t)('192.168.1.1')).toBeNull()
        expect(ipv4Address(t)('256.1.1.1')).toBe('common.ipv4')
        expect(positiveInteger(t)('8')).toBeNull()
        expect(positiveInteger(t)('0')).toBe('common.min1')
        expect(ntpServers(t)('')).toBeNull()
        expect(ntpServers(t)('ntp.nict.jp, time.windows.com')).toBeNull()
        expect(ntpServers(t)('-bad')).toBe('common.ntp')
    })
})
