import React from 'react'
import { OpenURL } from '../../wailsjs/go/main/App'

// Minimal, dependency-free Markdown renderer used for THIRD_PARTY_NOTICES.md.
// Supported: headings, paragraphs, fenced code blocks, (un)ordered lists, blockquotes,
// pipe tables, horizontal rules, `code`, **bold**, *italic*, [text](url) and bare URLs.
// HTML comments (e.g. the "BEGIN GENERATED" markers) are dropped.
// Output is built only from React elements (no dangerouslySetInnerHTML), so file content cannot inject markup.

const isSafeUrl = (url) => /^https?:\/\//i.test(url)

function ExternalLink({ href, children }) {
    if (!isSafeUrl(href)) return <>{children}</>
    return (
        <a
            href={href}
            title={href}
            onClick={(e) => {
                e.preventDefault()
                try {
                    const p = OpenURL(href)
                    if (p && p.catch) p.catch(() => {})
                } catch (err) {
                    // Not running inside Wails (e.g. plain vite dev): fall back to the browser
                    window.open(href, '_blank', 'noopener,noreferrer')
                }
            }}
        >
            {children}
        </a>
    )
}

const INLINE_RE =
    /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))|(<https?:\/\/[^>\s]+>)|(https?:\/\/[^\s<)]+)|(\*[^*\s][^*]*\*)/g

function renderInline(text, keyPrefix = 'i') {
    const out = []
    let last = 0
    let n = 0
    for (const m of text.matchAll(INLINE_RE)) {
        if (m.index > last) out.push(text.slice(last, m.index))
        const tok = m[0]
        const key = `${keyPrefix}-${n++}`
        if (m[1]) {
            out.push(<code key={key}>{tok.slice(1, -1)}</code>)
        } else if (m[2]) {
            out.push(<strong key={key}>{renderInline(tok.slice(2, -2), key)}</strong>)
        } else if (m[3]) {
            const mm = tok.match(/^\[([^\]]+)\]\((.+)\)$/)
            out.push(
                <ExternalLink key={key} href={mm[2]}>
                    {renderInline(mm[1], key)}
                </ExternalLink>
            )
        } else if (m[4]) {
            const url = tok.slice(1, -1)
            out.push(
                <ExternalLink key={key} href={url}>
                    {url}
                </ExternalLink>
            )
        } else if (m[5]) {
            // Trailing punctuation is not part of the URL
            const url = tok.replace(/[.,;:!?]+$/, '')
            out.push(
                <ExternalLink key={key} href={url}>
                    {url}
                </ExternalLink>
            )
            if (url.length < tok.length) out.push(tok.slice(url.length))
        } else if (m[6]) {
            out.push(<em key={key}>{renderInline(tok.slice(1, -1), key)}</em>)
        }
        last = m.index + tok.length
    }
    if (last < text.length) out.push(text.slice(last))
    return out
}

// --- Block parser ---
const RE_FENCE = /^\s*(```|~~~)/
const RE_HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/
const RE_HR = /^\s*([-*_])(\s*\1){2,}\s*$/
const RE_UL = /^\s*[-*+]\s+(.*)$/
const RE_OL = /^\s*\d+[.)]\s+(.*)$/
const RE_QUOTE = /^\s*>\s?(.*)$/
const RE_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/

const splitRow = (line) =>
    line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim())

function parseBlocks(src) {
    const lines = src.replace(/\r\n?/g, '\n').split('\n')
    const blocks = []
    let i = 0
    let inComment = false

    const startsBlock = (l) =>
        RE_FENCE.test(l) || RE_HEADING.test(l) || RE_HR.test(l) || RE_UL.test(l) || RE_OL.test(l) || RE_QUOTE.test(l)

    while (i < lines.length) {
        let line = lines[i]

        // HTML comments (outside code fences)
        if (inComment) {
            const end = line.indexOf('-->')
            if (end === -1) {
                i++
                continue
            }
            inComment = false
            line = line.slice(end + 3)
        }
        line = line.replace(/<!--[\s\S]*?-->/g, '')
        const open = line.indexOf('<!--')
        if (open !== -1) {
            inComment = true
            line = line.slice(0, open)
        }

        if (line.trim() === '') {
            i++
            continue
        }

        // Fenced code
        const fence = line.match(RE_FENCE)
        if (fence) {
            const marker = fence[1]
            const code = []
            i++
            while (i < lines.length && !lines[i].trim().startsWith(marker)) {
                code.push(lines[i])
                i++
            }
            i++ // closing fence
            blocks.push({ type: 'code', text: code.join('\n') })
            continue
        }

        const h = line.match(RE_HEADING)
        if (h) {
            blocks.push({ type: 'heading', level: h[1].length, text: h[2] })
            i++
            continue
        }

        if (RE_HR.test(line)) {
            blocks.push({ type: 'hr' })
            i++
            continue
        }

        // Table
        if (
            line.includes('|') &&
            i + 1 < lines.length &&
            RE_TABLE_SEP.test(lines[i + 1]) &&
            lines[i + 1].includes('-')
        ) {
            const header = splitRow(line)
            const rows = []
            i += 2
            while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
                rows.push(splitRow(lines[i]))
                i++
            }
            blocks.push({ type: 'table', header, rows })
            continue
        }

        // Lists
        if (RE_UL.test(line) || RE_OL.test(line)) {
            const ordered = RE_OL.test(line)
            const re = ordered ? RE_OL : RE_UL
            const items = []
            while (i < lines.length) {
                const m = lines[i].match(re)
                if (m) {
                    items.push(m[1])
                    i++
                } else if (/^\s{2,}\S/.test(lines[i]) && items.length && !startsBlock(lines[i])) {
                    items[items.length - 1] += ' ' + lines[i].trim() // wrapped item
                    i++
                } else {
                    break
                }
            }
            blocks.push({ type: ordered ? 'ol' : 'ul', items })
            continue
        }

        // Blockquote
        if (RE_QUOTE.test(line)) {
            const quote = []
            while (i < lines.length && RE_QUOTE.test(lines[i])) {
                quote.push(lines[i].match(RE_QUOTE)[1])
                i++
            }
            blocks.push({ type: 'quote', text: quote.join('\n') })
            continue
        }

        // Paragraph
        const para = []
        while (i < lines.length && lines[i].trim() !== '' && !(para.length && startsBlock(lines[i]))) {
            if (lines[i].includes('<!--')) break
            para.push(lines[i])
            i++
        }
        if (para.length === 0) {
            para.push(line)
            i++
        }
        blocks.push({ type: 'p', lines: para })
    }
    return blocks
}

function Paragraph({ lines, keyPrefix }) {
    // Line breaks in the source are kept as-is: copyright / license lines are line-oriented,
    // so joining them into one line (standard Markdown behaviour) would misrepresent the notice.
    const nodes = []
    lines.forEach((l, idx) => {
        nodes.push(...renderInline(l.trim().replace(/\\$/, ''), `${keyPrefix}-${idx}`))
        if (idx < lines.length - 1) nodes.push(<br key={`${keyPrefix}-br-${idx}`} />)
    })
    return <p className="mb-3">{nodes}</p>
}

const HEADING_CLASS = {
    1: 'h3 fw-bold border-bottom pb-2 mb-3',
    2: 'h5 fw-bold border-bottom pb-1 mt-4 mb-3',
    3: 'h6 fw-bold mt-4 mb-2',
    4: 'h6 fw-semibold mt-3 mb-2',
    5: 'small fw-semibold mt-3 mb-2',
    6: 'small fw-semibold text-muted mt-3 mb-2',
}

export default function MarkdownView({ source }) {
    const blocks = React.useMemo(() => parseBlocks(source || ''), [source])

    return (
        <div className="markdown-view">
            {blocks.map((b, idx) => {
                const key = `b${idx}`
                switch (b.type) {
                    case 'heading': {
                        const Tag = `h${b.level}`
                        return (
                            <Tag key={key} className={HEADING_CLASS[b.level]}>
                                {renderInline(b.text, key)}
                            </Tag>
                        )
                    }
                    case 'hr':
                        return <hr key={key} className="my-4" />
                    case 'code':
                        return (
                            <pre
                                key={key}
                                className="bg-body-tertiary border rounded p-3 small mb-3"
                                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                            >
                                <code>{b.text}</code>
                            </pre>
                        )
                    case 'ul':
                    case 'ol': {
                        const Tag = b.type
                        return (
                            <Tag key={key} className="mb-3">
                                {b.items.map((it, j) => (
                                    <li key={j}>{renderInline(it, `${key}-${j}`)}</li>
                                ))}
                            </Tag>
                        )
                    }
                    case 'quote':
                        return (
                            <blockquote key={key} className="border-start border-3 ps-3 text-muted mb-3">
                                <MarkdownView source={b.text} />
                            </blockquote>
                        )
                    case 'table':
                        return (
                            <div key={key} className="table-responsive mb-3">
                                <table className="table table-sm table-bordered align-middle mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            {b.header.map((c, j) => (
                                                <th key={j}>{renderInline(c, `${key}-h${j}`)}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {b.rows.map((r, j) => (
                                            <tr key={j}>
                                                {r.map((c, k) => (
                                                    <td key={k}>{renderInline(c, `${key}-${j}-${k}`)}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    default:
                        return <Paragraph key={key} lines={b.lines} keyPrefix={key} />
                }
            })}
        </div>
    )
}
