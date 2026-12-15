// Checks that all display text lives in src/locales/*.js and that the locale files are complete.
//
//   npm run check:locales
//
// 1. every locale file has the same keys
// 2. every key used by the source (t('...'), the form definitions) exists in the locale files
// 3. every message code of the backend (../internal/msg/codes.go) exists in the locale files
// 4. the source (outside src/locales) contains no Japanese display text
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const srcDir = join(root, 'src')
const localeDir = join(srcDir, 'locales')
const errors = []
const fail = (message) => errors.push(message)

// ---- 1. locale files ----
const locales = {}
for (const file of readdirSync(localeDir).filter((f) => f.endsWith('.js'))) {
    locales[file.replace(/\.js$/, '')] = (await import(pathToFileURL(join(localeDir, file)).href)).default
}
const codes = Object.keys(locales)
const allKeys = new Set(codes.flatMap((code) => Object.keys(locales[code])))
for (const code of codes) {
    for (const key of allKeys) {
        if (!(key in locales[code])) fail(`locales/${code}.js: missing key '${key}'`)
    }
    for (const [key, text] of Object.entries(locales[code])) {
        // an empty text is allowed: a sentence can be built from several keys and not need every part
        if (typeof text !== 'string') fail(`locales/${code}.js: '${key}' is not a string`)
    }
    if (!locales[code]['lang.label']) fail(`locales/${code}.js: 'lang.label' (name of the language) is missing`)
}
// {placeholders} must be the same in every language
for (const key of allKeys) {
    const sets = codes.map((code) =>
        [...(locales[code][key] ?? '').matchAll(/\{(\w+)\}/g)]
            .map((m) => m[1])
            .sort()
            .join(',')
    )
    if (new Set(sets).size > 1) fail(`'${key}': the {placeholders} differ between the languages (${sets.join(' / ')})`)
}

// ---- helper: source files ----
const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        return statSync(path).isDirectory() ? walk(path) : [path]
    })
const sources = walk(srcDir).filter((p) => ['.js', '.jsx'].includes(extname(p)) && !p.startsWith(localeDir))

// ---- 2a. t('literal') in the source ----
for (const file of sources) {
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/\bt\(\s*(['"])([^'"`$]+)\1/g)) {
        if (!allKeys.has(m[2])) fail(`${relative(root, file)}: unknown key '${m[2]}'`)
    }
}

// ---- 2b. keys that are built at run time (the form definitions, the stages ...) ----
const bundle = buildSync({
    entryPoints: [join(srcDir, 'lib', 'formSections.js')],
    bundle: true,
    format: 'esm',
    write: false,
}).outputFiles[0].text
const { makeSections } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))
const used = new Set()
makeSections((key) => {
    used.add(key)
    return key
})
const constants = await import(
    'data:text/javascript;base64,' +
        Buffer.from(
            buildSync({ entryPoints: [join(srcDir, 'lib', 'constants.js')], bundle: true, format: 'esm', write: false })
                .outputFiles[0].text
        ).toString('base64')
)
constants.AUTO_STAGES.forEach((stage) => used.add(`auto.stage.${stage}`))
;['pending', 'running', 'done', 'failed'].forEach((state) => used.add(`auto.state.${state}`))
// the folder browser: the texts depend on the kind of path (folder / file)
;['folder', 'file'].forEach((kind) => {
    used.add(`browse.title.${kind}`)
    used.add(`browse.hint.${kind}`)
})
;['switch', 'adapter'].forEach((kind) => {
    used.add(`hostpick.title.${kind}`)
    used.add(`hostpick.hint.${kind}`)
})
Object.values(constants.DEPLOY_MODES).forEach((mode) => {
    used.add(`conn.mode.${mode}`)
    used.add(`conn.mode.${mode}.desc`)
    used.add(`nav.mode.${mode}`)
})
for (const key of used) {
    if (!allKeys.has(key)) fail(`unknown key '${key}' (built at run time)`)
}

// ---- 3. message codes of the backend ----
const goCodes = readFileSync(join(root, '..', 'internal', 'msg', 'codes.go'), 'utf8')
for (const m of goCodes.matchAll(/=\s*"(msg\.[^"]+)"/g)) {
    if (!allKeys.has(m[1])) fail(`internal/msg/codes.go: '${m[1]}' is not in the locale files`)
}

// ---- 4. no Japanese display text outside the locale files (test code holds expected texts) ----
const cjk = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/
for (const file of sources.filter((p) => !/\.test\.jsx?$/.test(p))) {
    readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
            const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '')
            if (cjk.test(code)) fail(`${relative(root, file)}:${i + 1}: display text must be in src/locales/*.js`)
        })
}

if (errors.length > 0) {
    console.error(errors.map((e) => `  - ${e}`).join('\n'))
    console.error(`\ncheck:locales failed (${errors.length} problem${errors.length === 1 ? '' : 's'})`)
    process.exit(1)
}
console.log(`check:locales OK (${codes.join(', ')}; ${allKeys.size} keys)`)
