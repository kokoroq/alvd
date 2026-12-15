import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createBackendMock, emptyListing } from '../../test/mocks'

const backend = vi.hoisted(() => ({ current: null }))
vi.mock('../../../wailsjs/go/main/App', async () => (await import('../../test/mocks')).moduleOf(backend))

import FormSections from './FormSections'
import { makeSections, buildInitialForm } from '../../lib/formSections'
import { I18nProvider } from '../../i18n'
import ja from '../../locales/ja'

// The host: a tiny file system. BrowseRemote answers like the backend (an unknown path falls back to its parent).
const dir = (name, path) => ({ name, path, isDir: true, size: 0, modified: '2026-01-01 10:00', label: '' })
const file = (name, path, size = 2048) => ({ name, path, isDir: false, size, modified: '2026-01-01 10:00', label: '' })
const FS = {
    '': { path: '', entries: [{ ...dir('C:\\', 'C:\\'), label: 'OS' }, dir('D:\\', 'D:\\')] },
    'D:\\': { path: 'D:\\', parent: '', entries: [dir('ISO', 'D:\\ISO'), dir('Hyper-V', 'D:\\Hyper-V')] },
    'D:\\ISO': {
        path: 'D:\\ISO',
        parent: 'D:\\',
        entries: [file('azl.iso', 'D:\\ISO\\azl.iso', 5 * 1024 ** 3), file('readme.txt', 'D:\\ISO\\readme.txt')],
    },
    'D:\\Hyper-V': { path: 'D:\\Hyper-V', parent: 'D:\\', entries: [] },
}
const browse = async (path) => {
    let p = path
    while (p && !FS[p]) p = p.slice(0, p.lastIndexOf('\\')) || ''
    const l = FS[p] ?? FS['']
    return { success: true, code: '', params: null, detail: '', listing: emptyListing({ ...l, notFound: p !== path }) }
}

const t = (key) => ja[key] ?? key

function Harness({ sectionKey, initial = {} }) {
    const sections = [makeSections(t)[sectionKey]]
    const [form, setForm] = React.useState({ ...buildInitialForm(sections), ...initial })
    const onChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    return <FormSections sections={sections} form={form} fieldErrors={{}} onChange={onChange} />
}

const renderPaths = (initial) => {
    window.localStorage.setItem('alvd.lang', 'ja')
    render(
        <I18nProvider>
            <Harness sectionKey="paths" initial={initial} />
        </I18nProvider>
    )
}

beforeEach(() => {
    cleanup()
    backend.current = createBackendMock()
    backend.current.BrowseRemote = vi.fn(browse)
})

const browseButtons = () => screen.getAllByText(ja['browse.button'])

describe('picking a path on the host', () => {
    it('has a browse button for the three path fields only', () => {
        renderPaths()
        expect(browseButtons()).toHaveLength(3)
    })

    it('picks a folder with the mouse and puts it into the field', async () => {
        const user = userEvent.setup()
        renderPaths()
        await user.click(browseButtons()[0]) // VHDX path
        await screen.findByText('D:\\') // the drives
        await user.click(screen.getByText('D:\\'))
        await user.click(await screen.findByText('Hyper-V'))
        await waitFor(() => expect(screen.getByLabelText(ja['browse.address']).value).toBe('D:\\Hyper-V'))
        await user.click(screen.getByText(ja['browse.selectFolder']))
        expect(document.getElementById('field-vhdxPath').value).toBe('D:\\Hyper-V')
        expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('cannot select a folder in the list of drives', async () => {
        const user = userEvent.setup()
        renderPaths()
        await user.click(browseButtons()[0])
        await screen.findByText('D:\\')
        expect(screen.getByText(ja['browse.selectFolder']).disabled).toBe(true)
    })

    it('lists only .iso files for the ISO path, and all files on request', async () => {
        const user = userEvent.setup()
        renderPaths({ isoPath: 'D:\\ISO\\old.iso' }) // does not exist: starts at its parent
        await user.click(browseButtons()[2])
        await screen.findByText('azl.iso')
        expect(screen.getByText(ja['browse.notFound'])).toBeTruthy()
        expect(screen.queryByText('readme.txt')).toBeNull()
        await user.click(screen.getByLabelText(new RegExp(ja['browse.showAll'])))
        expect(screen.getByText('readme.txt')).toBeTruthy()
    })

    it('selects a file by double click', async () => {
        const user = userEvent.setup()
        renderPaths({ isoPath: 'D:\\ISO\\' })
        await user.click(browseButtons()[2])
        const row = await screen.findByText('azl.iso')
        expect(screen.getByText(ja['browse.selectFile']).disabled).toBe(true)
        await user.dblClick(row)
        expect(document.getElementById('field-isoPath').value).toBe('D:\\ISO\\azl.iso')
    })

    it('goes up, and back to a visited folder without asking the host again', async () => {
        const user = userEvent.setup()
        renderPaths({ isoPath: 'D:\\ISO\\azl.iso' })
        await user.click(browseButtons()[2])
        await screen.findByText('azl.iso')
        await user.click(screen.getByLabelText(ja['browse.up']))
        await screen.findByText('Hyper-V')
        const calls = backend.current.BrowseRemote.mock.calls.length
        await user.click(screen.getByText('ISO'))
        await screen.findByText('azl.iso')
        await user.click(screen.getByLabelText(ja['browse.up']))
        await screen.findByText('Hyper-V')
        // 'D:\' was cached: only 'D:\ISO' was asked for once more... and that one was cached too
        expect(backend.current.BrowseRemote.mock.calls.length).toBe(calls)
    })

    it('shows the reason when the host cannot be read and keeps the typed value', async () => {
        const user = userEvent.setup()
        backend.current.BrowseRemote = vi.fn(async () => ({
            success: false,
            code: 'msg.browse.failed',
            params: null,
            detail: 'WinRM cannot connect',
            listing: emptyListing(),
        }))
        renderPaths({ vhdxPath: 'D:\\VHD' })
        await user.click(browseButtons()[0])
        expect(await screen.findByText(new RegExp(ja['msg.browse.failed']))).toBeTruthy()
        expect(screen.getByText(/WinRM cannot connect/)).toBeTruthy()
        await user.click(screen.getByText(ja['common.cancel']))
        expect(document.getElementById('field-vhdxPath').value).toBe('D:\\VHD')
    })

    it('goes to a path typed in the address field', async () => {
        const user = userEvent.setup()
        renderPaths()
        await user.click(browseButtons()[0])
        await screen.findByText('D:\\')
        await user.type(screen.getByLabelText(ja['browse.address']), 'D:\\ISO{Enter}')
        await screen.findByText('azl.iso')
    })
})

describe('time zone field', () => {
    it('is a list of Windows time zone IDs where "do not change" is the empty value', async () => {
        window.localStorage.setItem('alvd.lang', 'ja')
        render(
            <I18nProvider>
                <Harness sectionKey="ntp" />
            </I18nProvider>
        )
        const select = document.getElementById('field-timeZone')
        expect(select.value).toBe('')
        expect(select.options[0].textContent).toBe(ja['f.timeZone.none'])
        await userEvent.setup().selectOptions(select, 'Tokyo Standard Time')
        expect(select.value).toBe('Tokyo Standard Time')
        expect([...select.options].find((o) => o.value === 'Tokyo Standard Time').textContent).toBe(
            '(UTC+09:00) Tokyo Standard Time'
        )
    })

    it('keeps a time zone of a hand-edited file that is not in the list', () => {
        window.localStorage.setItem('alvd.lang', 'ja')
        render(
            <I18nProvider>
                <Harness sectionKey="ntp" initial={{ timeZone: 'Brand New Standard Time' }} />
            </I18nProvider>
        )
        expect(document.getElementById('field-timeZone').value).toBe('Brand New Standard Time')
    })
})

describe('picking a virtual switch / network adapter of the host', () => {
    const NETWORK = {
        switches: [
            { name: 'ExtSwitch', type: 'External', adapter: 'Intel(R) I350' },
            { name: 'Internal1', type: 'Internal', adapter: '' },
        ],
        adapters: [
            { name: 'Ethernet', description: 'Intel(R) I350', status: 'Up', linkSpeed: '1 Gbps', usedBy: 'ExtSwitch' },
            { name: 'Ethernet 2', description: 'Realtek', status: 'Up', linkSpeed: '10 Gbps', usedBy: '' },
        ],
    }
    const renderSwitch = (initial) => {
        window.localStorage.setItem('alvd.lang', 'ja')
        render(
            <I18nProvider>
                <Harness sectionKey="vswitch" initial={{ selectSwitch: 'existing', ...initial }} />
            </I18nProvider>
        )
    }
    const ok = (network) => async () => ({ success: true, code: '', params: null, detail: '', network })

    it('picks an existing switch', async () => {
        const user = userEvent.setup()
        backend.current.ListHostNetwork = vi.fn(ok(NETWORK))
        renderSwitch()
        await user.click(screen.getByText(ja['hostpick.button']))
        await user.click(await screen.findByText('Internal1'))
        await user.click(screen.getByText(ja['browse.selectFile']))
        expect(document.getElementById('field-existExternalSwitchName').value).toBe('Internal1')
        expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('picks a free adapter and does not allow one that a switch uses', async () => {
        const user = userEvent.setup()
        backend.current.ListHostNetwork = vi.fn(ok(NETWORK))
        renderSwitch({ selectSwitch: 'new' })
        await user.click(screen.getByText(ja['hostpick.button']))
        await screen.findByText('Ethernet 2')
        expect(screen.getByText(ja['hostpick.inUse'].replace('{name}', 'ExtSwitch'))).toBeTruthy()
        await user.click(screen.getByText('Ethernet', { selector: 'span' }))
        expect(screen.getByText(ja['browse.selectFile']).disabled).toBe(true)
        await user.dblClick(screen.getByText('Ethernet 2'))
        expect(document.getElementById('field-networkAdapterName').value).toBe('Ethernet 2')
    })

    it('tells when the host has no switch, and the typed value stays when the host fails', async () => {
        const user = userEvent.setup()
        backend.current.ListHostNetwork = vi.fn(ok({ switches: [], adapters: [] }))
        renderSwitch()
        await user.click(screen.getByText(ja['hostpick.button']))
        expect(await screen.findByText(ja['hostpick.emptySwitch'])).toBeTruthy()
        await user.click(screen.getByText(ja['common.cancel']))

        backend.current.ListHostNetwork = vi.fn(async () => ({
            success: false,
            code: 'msg.network.failed',
            params: null,
            detail: 'Get-VMSwitch is not recognized',
            network: { switches: [], adapters: [] },
        }))
        await user.type(document.getElementById('field-existExternalSwitchName'), 'MySwitch')
        await user.click(screen.getByText(ja['hostpick.button']))
        expect(await screen.findByText(/Get-VMSwitch is not recognized/)).toBeTruthy()
        await user.click(screen.getByText(ja['common.cancel']))
        expect(document.getElementById('field-existExternalSwitchName').value).toBe('MySwitch')
    })

    it('explains what to check when the host refuses the sign-in', async () => {
        const user = userEvent.setup()
        backend.current.ListHostNetwork = vi.fn(async () => ({
            success: false,
            code: 'msg.host.accessdenied',
            params: null,
            detail: 'Access is denied. [AccessDenied,PSSessionOpenFailed]',
            network: { switches: [], adapters: [] },
        }))
        renderSwitch()
        await user.click(screen.getByText(ja['hostpick.button']))
        expect(await screen.findByText(/LocalAccountTokenFilterPolicy/)).toBeTruthy()
        expect(screen.getByText(/AccessDenied,PSSessionOpenFailed/)).toBeTruthy()
    })
})
