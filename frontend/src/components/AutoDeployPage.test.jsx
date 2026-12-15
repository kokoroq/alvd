import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createBackendMock, okResult, failResult } from '../test/mocks'

const backend = vi.hoisted(() => ({ current: null }))
const events = vi.hoisted(() => ({ handlers: {} }))
vi.mock('../../wailsjs/go/main/App', async () => (await import('../test/mocks')).moduleOf(backend))
vi.mock('../../wailsjs/runtime/runtime', () => ({
    EventsOn: (name, cb) => {
        events.handlers[name] = cb
        return () => delete events.handlers[name]
    },
}))

import AutoDeployPage from './AutoDeployPage'
import { I18nProvider } from '../i18n'
import ja from '../locales/ja'

const fieldInput = (key) => document.getElementById(`field-${key}`)

async function fill(user, values) {
    for (const [key, value] of Object.entries(values)) {
        const el = fieldInput(key)
        if (el.tagName === 'SELECT') await user.selectOptions(el, value)
        else await user.type(el, value)
    }
}

const VALID = {
    selectSwitch: 'new',
    newExternalSwitchName: 'vSwitch',
    networkAdapterName: 'Ethernet',
    vhdxPath: 'D:\\VHD\\',
    vmConfigPath: 'D:\\VM\\',
    isoPath: 'D:\\ISO\\azl.iso',
    nodeName: 'AZL-Node01',
    vCPUCount: '8',
    vmMemory: '32',
    bootDiskSize: '128',
    s2DDiskCount: '4',
    s2DDiskSize: '1024',
    computerName: 'AL-Node1',
    adminPassword: 'ro0t$MCSEN2026',
    adminPasswordConfirm: 'ro0t$MCSEN2026',
    ipv4Address: '192.168.1.100',
    prefixLength: '24',
    defaultGateway: '192.168.1.1',
    dnsAddress: '192.168.1.1',
}

const renderPage = (onBack = vi.fn()) => {
    window.localStorage.setItem('alvd.lang', 'ja')
    render(
        <I18nProvider>
            <AutoDeployPage onBack={onBack} />
        </I18nProvider>
    )
    return onBack
}

beforeEach(() => {
    cleanup()
    backend.current = createBackendMock()
    events.handlers = {}
})

describe('AutoDeployPage', () => {
    it('shows every parameter on one screen, with the unsupported-method banner', async () => {
        const user = userEvent.setup()
        renderPage()
        expect(screen.getByText(ja['auto.banner'])).toBeTruthy()
        // the fields of the virtual switch depend on the selection
        await user.selectOptions(fieldInput('selectSwitch'), 'new')
        for (const key of [...Object.keys(VALID), 'adminAccount']) expect(fieldInput(key), key).toBeTruthy()
        // the administrator account is fixed
        expect(fieldInput('adminAccount').value).toBe('Administrator')
        expect(fieldInput('adminAccount').readOnly).toBe(true)
        // the credential of the VM is not asked for: it is the administrator set by Autounattend.xml
        expect(fieldInput('vmUsername')).toBeNull()
    })

    it('has the save / open buttons at the top, above the parameters', async () => {
        renderPage()
        for (const label of [ja['main.saveAs'], ja['main.open']]) {
            const button = screen.getByText(label).closest('button')
            // the button comes before the first field and before the start button in the document
            expect(
                button.compareDocumentPosition(fieldInput('selectSwitch')) & Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy()
            expect(
                button.compareDocumentPosition(screen.getByText(ja['auto.start']).closest('button')) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy()
        }
    })

    it('sends the selected time zone', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, { ...VALID, timeZone: 'Tokyo Standard Time' })
        await user.click(screen.getByText(ja['auto.start']))
        await waitFor(() => expect(backend.current.RunAutoDeploy).toHaveBeenCalledTimes(1))
        expect(backend.current.RunAutoDeploy.mock.calls[0][0].timeZone).toBe('Tokyo Standard Time')
    })

    it('sends an empty time zone (= do not change) when none is selected', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, VALID)
        await user.click(screen.getByText(ja['auto.start']))
        await waitFor(() => expect(backend.current.RunAutoDeploy).toHaveBeenCalledTimes(1))
        expect(backend.current.RunAutoDeploy.mock.calls[0][0].timeZone).toBe('')
    })

    it('does not call the backend when the input is invalid', async () => {
        const user = userEvent.setup()
        renderPage()
        await user.click(screen.getByText(ja['auto.start']))
        expect(backend.current.RunAutoDeploy).not.toHaveBeenCalled()
        expect(screen.getByText(ja['main.errFields'])).toBeTruthy()
        expect(screen.getAllByText(ja['common.required']).length).toBeGreaterThan(3)
    })

    it('rejects a wrong computer name and mismatching passwords', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, { ...VALID, computerName: 'bad name', adminPasswordConfirm: 'other' })
        await user.click(screen.getByText(ja['auto.start']))
        expect(backend.current.RunAutoDeploy).not.toHaveBeenCalled()
        expect(screen.getByText(ja['common.computerName'])).toBeTruthy()
        expect(screen.getByText(ja['common.passwordMismatch'])).toBeTruthy()
    })

    it('runs the auto deploy: the password is a separate argument and not part of the variables', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, VALID)
        await user.click(screen.getByText(ja['auto.start']))

        await waitFor(() => expect(backend.current.RunAutoDeploy).toHaveBeenCalledTimes(1))
        const [vars, password] = backend.current.RunAutoDeploy.mock.calls[0]
        expect(password).toBe(VALID.adminPassword)
        expect(vars.currentPhase).toBe('Auto')
        expect(vars.computerName).toBe('AL-Node1')
        expect(vars.nodeName).toBe('AZL-Node01')
        expect(JSON.stringify(vars)).not.toContain('MCSEN')
        expect(vars).not.toHaveProperty('adminPassword')

        // the result: message code of the backend -> localized text + log path
        await waitFor(() => expect(screen.getByText(/自動デプロイが完了しました/)).toBeTruthy())
        expect(screen.getByText(/C:\\logs\\auto\.log/)).toBeTruthy()
    })

    it('shows the progress sent by the backend and the stage that failed', async () => {
        let finish
        backend.current.RunAutoDeploy = vi.fn(() => new Promise((resolve) => (finish = resolve)))
        const user = userEvent.setup()
        renderPage()
        await fill(user, VALID)
        await user.click(screen.getByText(ja['auto.start']))
        await waitFor(() => expect(events.handlers['alvd:auto-progress']).toBeTruthy())

        // while running: the buttons are disabled and the stages are listed
        expect(screen.getByText(ja['auto.running']).closest('button').disabled).toBe(true)
        expect(screen.getByText(ja['main.saveAs']).closest('button').disabled).toBe(true)
        expect(screen.getByText(ja['main.back']).closest('button').disabled).toBe(true)

        act(() => events.handlers['alvd:auto-progress']({ stage: 'createVM', state: 'done' }))
        act(() => events.handlers['alvd:auto-progress']({ stage: 'unattendISO', state: 'done' }))
        act(() => events.handlers['alvd:auto-progress']({ stage: 'installOS', state: 'failed' }))
        const row = (stage) => screen.getByText(ja[`auto.stage.${stage}`]).closest('li')
        expect(row('createVM').textContent).toContain(ja['auto.state.done'])
        expect(row('installOS').textContent).toContain(ja['auto.state.failed'])
        expect(row('setup').textContent).toContain(ja['auto.state.pending'])

        await act(async () => finish(failResult('msg.auto.failed', { log: 'C:\\logs\\x.log' })))
        expect(screen.getByText(/自動デプロイに失敗しました/)).toBeTruthy()
        expect(screen.getByText(ja['auto.start'])).toBeTruthy()
    })

    it('saves alvd.json without the password', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, VALID)
        await user.click(screen.getByText(ja['main.saveAs']))
        await waitFor(() => expect(backend.current.SaveJSONFile).toHaveBeenCalled())
        const [vars, title] = backend.current.SaveJSONFile.mock.calls[0]
        expect(title).toBe(ja['main.dialog.save'])
        expect(vars.currentPhase).toBe('Auto')
        expect(JSON.stringify(vars)).not.toContain('MCSEN')
    })

    it('loads alvd.json of the recommended deploy (no computer name) and of the auto deploy', async () => {
        const recommended = { currentPhase: 'Phase.2', nodeName: 'AZL-Node01', ipv4Address: '10.0.0.5', vCPUCount: '4' }
        backend.current.LoadJSONFile = vi.fn(async () =>
            okResult('msg.json.loaded', { params: { path: 'x.json' }, jdata: recommended })
        )
        const user = userEvent.setup()
        renderPage()
        await user.click(screen.getByText(ja['main.open']))
        await waitFor(() => expect(fieldInput('nodeName').value).toBe('AZL-Node01'))
        expect(fieldInput('ipv4Address').value).toBe('10.0.0.5')
        expect(fieldInput('computerName').value).toBe('')
        expect(fieldInput('adminAccount').value).toBe('Administrator')
    })
})
