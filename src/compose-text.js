// NFC composes a voiced kana, but it also maps each CJK compatibility ideograph to the unified
// ideograph it equals, and the shape it stands for in a description goes with it: 艹 U+FA5E is the
// grass head split into 十十, 艹 U+8279 the joined one. The same rule as Glyph Atlas's `compose`.

const COMPATIBILITY = /[\uF900-\uFAFF\u{2F800}-\u{2FA1F}]/u
const RUNS = /[^\uF900-\uFAFF\u{2F800}-\u{2FA1F}]+/gu

/** `text` in NFC with its CJK compatibility ideographs kept as written. @param {string} text */
export const composeKeepingCompatibility = text =>
  COMPATIBILITY.test(text) ? text.replace(RUNS, run => run.normalize('NFC')) : text.normalize('NFC')
