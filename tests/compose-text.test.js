import { describe, expect, test } from 'bun:test'
import { composeKeepingCompatibility } from '../src/compose-text.js'
import { glyphSequence } from '../app/lib/compose.js'

describe('composeKeepingCompatibility', () => {
  test('keeps a compatibility ideograph inside a description', () => {
    // 䕃 U+4543 U+E0103 (MJ004167) is ⿱ 艹 U+FA5E 隂 U+E0100: NFC would make the split 艹 joined.
    const split = '⿱\uFA5E隂\u{E0100}'
    expect(composeKeepingCompatibility(split)).toBe(split)
    expect(split.normalize('NFC')).not.toBe(split)
    expect(glyphSequence(split, '')).toBe(split)
  })
  test('composes everything else', () => {
    expect(composeKeepingCompatibility('か\u3099')).toBe('が')
    expect(composeKeepingCompatibility('は\u3099\uFA66')).toBe('ば\uFA66')
    expect(composeKeepingCompatibility('⿰亻哥')).toBe('⿰亻哥')
  })
})
