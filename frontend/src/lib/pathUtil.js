// Helpers for the Windows paths of the Hyper-V host (the folder browser).

// The root of a path: "C:\" or "\\server\share\". '' when the path has none.
const ROOT = /^(?:[A-Za-z]:\\|\\\\[^\\/]+\\[^\\/]+\\?)/

// Splits a path into the parts of a breadcrumb: [{ name, path }] from the root down.
// 'D:\Hyper-V\VHD' -> [{ name: 'D:\', path: 'D:\' }, { name: 'Hyper-V', path: 'D:\Hyper-V' }, { name: 'VHD', path: 'D:\Hyper-V\VHD' }]
export const splitPath = (path) => {
    const m = ROOT.exec(path || '')
    if (!m) return []
    const root = m[0].endsWith('\\') ? m[0] : `${m[0]}\\`
    const parts = [{ name: root, path: root }]
    let current = root
    for (const name of path.slice(m[0].length).split('\\').filter(Boolean)) {
        current = current.endsWith('\\') ? current + name : `${current}\\${name}`
        parts.push({ name, path: current })
    }
    return parts
}

// "1.5 GB" (binary units, like Explorer)
export const formatSize = (bytes) => {
    if (!Number.isFinite(bytes) || bytes < 0) return ''
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    let value = bytes
    let i = 0
    while (value >= 1024 && i < units.length - 1) {
        value /= 1024
        i++
    }
    return `${i === 0 ? value : value.toFixed(value >= 100 ? 0 : 1)} ${units[i]}`
}

// true when the file name ends with one of the extensions (case-insensitive); no extensions = every file
export const hasExtension = (name, extensions) =>
    !extensions || extensions.length === 0 || extensions.some((ext) => name.toLowerCase().endsWith(ext.toLowerCase()))
