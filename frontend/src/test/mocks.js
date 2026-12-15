import { vi } from 'vitest'

// Replaces the generated Wails bindings (they only exist inside the Wails window).
// Usage (top of a test file): vi.mock('../../wailsjs/go/main/App', () => appMock) etc.
export const okResult = (code = 'msg.auto.success', extra = {}) => ({
    success: true,
    code,
    params: null,
    noticeCode: '',
    noticeParams: null,
    log: '',
    detail: '',
    ...extra,
})

export const emptyListing = (extra = {}) => ({
    path: '',
    parent: '',
    notFound: false,
    selected: '',
    truncated: false,
    entries: [],
    ...extra,
})

export const failResult = (code, extra = {}) => okResult(code, { success: false, ...extra })

export const createBackendMock = () => ({
    GetAppVersion: vi.fn(async () => '0.0.0'),
    SaveCredential: vi.fn(async () => okResult('msg.conn.verified')),
    TestConnection: vi.fn(async () => okResult('msg.conn.success', { params: { host: 'h', port: '5985' } })),
    RunAutoDeploy: vi.fn(async () => okResult('msg.auto.success', { log: 'C:\\logs\\auto.log' })),
    RunRemotePS: vi.fn(async () => okResult('msg.create.success')),
    VMLogin: vi.fn(async () => okResult('msg.vm.credVerified')),
    TestVMCredential: vi.fn(async () => okResult('msg.vmtest.ok')),
    SaveJSONFile: vi.fn(async () => okResult('msg.json.saved', { params: { path: 'a.json', bytes: '1' } })),
    LoadJSONFile: vi.fn(),
    OpenURL: vi.fn(),
    ListHostNetwork: vi.fn(async () => ({
        success: true,
        code: '',
        params: null,
        detail: '',
        network: { switches: [], adapters: [] },
    })),
    BrowseRemote: vi.fn(async () => ({ success: true, code: '', params: null, detail: '', listing: emptyListing() })),
})

// A module with the functions of createBackendMock that call the function of the same name of
// `holder.current`. vi.mock factories run before the imports, so the backend object is looked up
// at call time (the tests replace holder.current before every test).
export const moduleOf = (holder) =>
    Object.fromEntries(
        Object.keys(createBackendMock()).map((name) => [name, (...args) => holder.current[name](...args)])
    )
