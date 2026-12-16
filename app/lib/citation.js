const pairs = new Map([['(', ')'], ['[', ']'], ['（', '）'], ['「', '」'], ['『', '』'], ['【', '】'], ['《', '》'], ['〈', '〉']])
const closers = new Set(pairs.values())

/** A closing bracket can end the citation or belong to the URL itself.
 * @param {string} token */
function address(token) {
  const stack = []
  let end = 0
  for (const char of token) {
    if (pairs.has(char)) stack.push(pairs.get(char))
    else if (closers.has(char) && stack.pop() !== char) break
    end += char.length
  }
  return token.slice(0, end).replace(/[.,;:!?'，。；：！？、]+$/u, '')
}

/** Keep the original address visible, including fragments and non-Latin filenames.
 * @param {string} source */
export function citationParts(source) {
  /** @type {{text: string, href: string | null}[]} */
  const parts = []
  if (!source) return parts
  const addresses = /(?<![\w@./-])https?:\/\/[^\s/]\S*/gi
  let start = 0
  for (let match; (match = addresses.exec(source));) {
    const text = address(match[0])
    if (/[\\<>"\p{Cc}\p{Cf}]/u.test(text)) continue
    let url
    try { url = new URL(text) } catch { continue }
    if (url.username || url.password || !url.hostname.includes('.') || url.hostname.split('.').includes('')) continue

    if (start < match.index) parts.push({ text:source.slice(start, match.index), href:null })
    parts.push({ text, href:url.href })
    start = match.index + text.length
    addresses.lastIndex = start
  }
  if (start < source.length) parts.push({ text:source.slice(start), href:null })
  return parts
}
