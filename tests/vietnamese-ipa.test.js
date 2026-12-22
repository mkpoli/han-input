import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_NOM_IPA_VARIETY,
  NOM_IPA_VARIETIES,
  isNomIpaVariety,
  nomReadingIpas,
  parseVietnameseSyllable,
  vietnameseToIpa,
} from '../src/vietnamese-ipa.js'
import { seriesFilters, seriesQuery } from '../app/lib/series.js'

describe('Vietnamese Quốc Ngữ syllable parser', () => {
  test('parses smooth and checked tones in both NFC and NFD', () => {
    expect(parseVietnameseSyllable('ba')).toEqual({ initial: 'b', final: 'a', tone: 1, checked: false })
    expect(parseVietnameseSyllable('bà')).toEqual({ initial: 'b', final: 'a', tone: 2, checked: false })
    expect(parseVietnameseSyllable('bá')).toEqual({ initial: 'b', final: 'a', tone: 3, checked: false })
    expect(parseVietnameseSyllable('bả')).toEqual({ initial: 'b', final: 'a', tone: 4, checked: false })
    expect(parseVietnameseSyllable('bã')).toEqual({ initial: 'b', final: 'a', tone: 5, checked: false })
    expect(parseVietnameseSyllable('bạ')).toEqual({ initial: 'b', final: 'a', tone: 6, checked: false })
    expect(parseVietnameseSyllable('bát')).toEqual({ initial: 'b', final: 'at', tone: 3, checked: true })
    expect(parseVietnameseSyllable('bạt')).toEqual({ initial: 'b', final: 'at', tone: 6, checked: true })
    expect(parseVietnameseSyllable('tiếng'.normalize('NFD'))).toEqual({
      initial: 't', final: 'iêng', tone: 3, checked: false,
    })
  })

  test('handles gi, giê, qu, and capitalized syllables', () => {
    expect(parseVietnameseSyllable('gì')).toEqual({ initial: 'gi', final: 'i', tone: 2, checked: false })
    expect(parseVietnameseSyllable('gìn')).toEqual({ initial: 'gi', final: 'in', tone: 2, checked: false })
    expect(parseVietnameseSyllable('già')).toEqual({ initial: 'gi', final: 'a', tone: 2, checked: false })
    expect(parseVietnameseSyllable('giết')).toEqual({ initial: 'gi', final: 'iêt', tone: 3, checked: true })
    expect(parseVietnameseSyllable('giền')).toEqual({ initial: 'gi', final: 'ên', tone: 2, checked: false })
    expect(parseVietnameseSyllable('qua')).toEqual({ initial: 'q', final: 'ua', tone: 1, checked: false })
    expect(parseVietnameseSyllable('quốc')).toEqual({ initial: 'q', final: 'uôc', tone: 3, checked: true })
    expect(parseVietnameseSyllable('Bạch')).toEqual({ initial: 'b', final: 'ach', tone: 6, checked: true })
  })

  test('rejects archaic Middle Vietnamese spellings, multi-word input, and invalid finals', () => {
    expect(parseVietnameseSyllable('blời')).toBeNull()
    expect(parseVietnameseSyllable('tlứng')).toBeNull()
    expect(parseVietnameseSyllable('ꞗợ')).toBeNull()
    expect(parseVietnameseSyllable('hà nội')).toBeNull()
    expect(parseVietnameseSyllable('')).toBeNull()
    expect(parseVietnameseSyllable('q')).toBeNull()
    expect(parseVietnameseSyllable('a\u0300\u0301')).toBeNull()
  })
})

describe('Northern Vietnamese (Hanoi) IPA', () => {
  test('renders all six smooth tones and two checked tones', () => {
    expect(vietnameseToIpa('ba', 'hanoi')).toBe('ɓaː˧˧')
    expect(vietnameseToIpa('bà', 'hanoi')).toBe('ɓaː˨˩')
    expect(vietnameseToIpa('bá', 'hanoi')).toBe('ɓaː˧˦')
    expect(vietnameseToIpa('bả', 'hanoi')).toBe('ɓaː˧˩')
    expect(vietnameseToIpa('bã', 'hanoi')).toBe('ɓaː˦ˀ˥')
    expect(vietnameseToIpa('bạ', 'hanoi')).toBe('ɓaː˧˨ʔ')
    expect(vietnameseToIpa('bát', 'hanoi')).toBe('ɓaːt̚˧˦')
    expect(vietnameseToIpa('bạt', 'hanoi')).toBe('ɓaːt̚˧˨ʔ')
    expect(vietnameseToIpa('bat', 'hanoi')).toBeNull() // unchecked tone on checked coda
  })

  test('reflects Hanoi mergers and palatal/labiovelar codas', () => {
    expect(vietnameseToIpa('trời', 'hanoi')).toBe('tɕəːj˨˩')
    expect(vietnameseToIpa('chữ', 'hanoi')).toBe('tɕɨ˦ˀ˥')
    expect(vietnameseToIpa('sao', 'hanoi')).toBe('saːw˧˧')
    expect(vietnameseToIpa('xưa', 'hanoi')).toBe('sɨə˧˧')
    expect(vietnameseToIpa('dân', 'hanoi')).toBe('zən˧˧')
    expect(vietnameseToIpa('già', 'hanoi')).toBe('zaː˨˩')
    expect(vietnameseToIpa('rừng', 'hanoi')).toBe('zɨŋ˨˩')
    expect(vietnameseToIpa('khác', 'hanoi')).toBe('xaːk̚˧˦')
    expect(vietnameseToIpa('anh', 'hanoi')).toBe('ʔajŋ̟˧˧')
    expect(vietnameseToIpa('sách', 'hanoi')).toBe('sajk̟̚˧˦')
    expect(vietnameseToIpa('đồng', 'hanoi')).toBe('ɗəwŋ͡m˨˩')
    expect(vietnameseToIpa('học', 'hanoi')).toBe('hawk͡p̚˧˨ʔ')
    expect(vietnameseToIpa('rượu', 'hanoi')).toBe('ziəw˧˨ʔ')
    expect(vietnameseToIpa('cừu', 'hanoi')).toBe('kiw˨˩')
    expect(vietnameseToIpa('qua', 'hanoi')).toBe('kwaː˧˧')
    expect(vietnameseToIpa('quốc', 'hanoi')).toBe('kuək̚˧˦')
  })
})

describe('Southern Vietnamese (Saigon / Ho Chi Minh City) IPA', () => {
  test('merges hỏi and ngã tones and preserves retroflex/approximant initials', () => {
    expect(vietnameseToIpa('bả', 'saigon')).toBe('ɓaː˨˩˦')
    expect(vietnameseToIpa('bã', 'saigon')).toBe('ɓaː˨˩˦')
    expect(vietnameseToIpa('trời', 'saigon')).toBe('ʈəːj˨˩')
    expect(vietnameseToIpa('sao', 'saigon')).toBe('ʂaːw˧˧')
    expect(vietnameseToIpa('rừng', 'saigon')).toBe('ɹɨŋ˨˩')
    expect(vietnameseToIpa('dân', 'saigon')).toBe('jəŋ˧˧')
    expect(vietnameseToIpa('giết', 'saigon')).toBe('jiək̚˦˥')
    expect(vietnameseToIpa('giền', 'hanoi')).toBe('zen˨˩')
    expect(vietnameseToIpa('giền', 'saigon')).toBe('jəːn˨˩')
    expect(vietnameseToIpa('khác', 'saigon')).toBe('kʰaːk̚˦˥')
    expect(vietnameseToIpa('qua', 'saigon')).toBe('waː˧˧')
    expect(vietnameseToIpa('quốc', 'saigon')).toBe('wək̚˦˥')
  })

  test('reflects Southern coda mergers and optional labial medials', () => {
    expect(vietnameseToIpa('bát', 'saigon')).toBe('ɓaːk̚˦˥')
    expect(vietnameseToIpa('anh', 'saigon')).toBe('ʔan˧˧')
    expect(vietnameseToIpa('sách', 'saigon')).toBe('ʂat̚˦˥')
    expect(vietnameseToIpa('bình', 'saigon')).toBe('ɓɨn˨˩')
    expect(vietnameseToIpa('bệnh', 'saigon')).toBe('ɓəːn˨˩˨')
    expect(vietnameseToIpa('rượu', 'saigon')).toBe('ɹɨəw˨˩˨')
    expect(vietnameseToIpa('xuân', 'saigon')).toBe('s⁽ʷ⁾əŋ˧˧')
  })
})

describe('Jing / Gin Three Islands (京族三島音) IPA', () => {
  test('renders attested 5 smooth tones and 2 native checked tones', () => {
    expect(vietnameseToIpa('ba', 'jing')).toBe('ɓaː˧˧')
    expect(vietnameseToIpa('bà', 'jing')).toBe('ɓaː˧˩')
    expect(vietnameseToIpa('bá', 'jing')).toBe('ɓaː˧˥')
    expect(vietnameseToIpa('bả', 'jing')).toBe('ɓaː˨˩˦')
    expect(vietnameseToIpa('bã', 'jing')).toBe('ɓaː˨˩˦')
    expect(vietnameseToIpa('bạ', 'jing')).toBe('ɓaː˩˩')
    expect(vietnameseToIpa('bát', 'jing')).toBe('ɓaːt̚˧˥')
    expect(vietnameseToIpa('bạt', 'jing')).toBe('ɓaːt̚˨˨')
  })

  test('reflects attested Jing consonant and final correspondences', () => {
    expect(vietnameseToIpa('sao', 'jing')).toBe('tʰaːu˧˧')
    expect(vietnameseToIpa('sớm', 'jing')).toBe('tʰəːm˧˥')
    expect(vietnameseToIpa('chuối', 'jing')).toBe('tsuəi˧˥')
    expect(vietnameseToIpa('dân', 'jing')).toBe('jən˧˧')
    expect(vietnameseToIpa('già', 'jing')).toBe('jaː˧˩')
    expect(vietnameseToIpa('rừng', 'jing')).toBe('jɯŋ˧˩')
    expect(vietnameseToIpa('anh', 'jing')).toBe('ʔaːn˧˧')
    expect(vietnameseToIpa('sách', 'jing')).toBe('tʰaːt̚˧˥')
    expect(vietnameseToIpa('bình', 'jing')).toBe('ɓin˧˩')
    expect(vietnameseToIpa('lịch', 'jing')).toBe('lit̚˨˨')
    expect(vietnameseToIpa('rượu', 'jing')).toBe('jiəu˩˩')
    expect(vietnameseToIpa('cừu', 'jing')).toBe('kiu˧˩')
    expect(vietnameseToIpa('qua', 'jing')).toBe('kʷaː˧˧')
    expect(vietnameseToIpa('hoà', 'jing')).toBe('hʷaː˧˩')
  })

  test('omits lexically split or unattested Jing forms rather than guessing', () => {
    expect(vietnameseToIpa('trời', 'jing')).toBeNull() // tr splits /t/ vs /j/
    expect(vietnameseToIpa('nhà', 'jing')).toBeNull() // nh splits /ɲ/ vs /j/
    expect(vietnameseToIpa('pin', 'jing')).toBeNull() // /p/ restricted to Cantonese loans in Jing
    expect(vietnameseToIpa('bệnh', 'jing')).toBeNull() // ênh merger unattested
    expect(vietnameseToIpa('lệch', 'jing')).toBeNull() // êch merger unattested
    expect(vietnameseToIpa('xuân', 'jing')).toBeNull() // non-velar labial medial
    expect(vietnameseToIpa('toán', 'jing')).toBeNull() // non-velar labial medial
    expect(vietnameseToIpa('cửi', 'jing')).toBeNull() // ưi absent from 104-final table
  })

  test('nomReadingIpas returns all three varieties together', () => {
    expect(nomReadingIpas('sách')).toEqual({
      hanoi: 'sajk̟̚˧˦',
      saigon: 'ʂat̚˦˥',
      jing: 'tʰaːt̚˧˥',
    })
    expect(nomReadingIpas('trời')).toEqual({
      hanoi: 'tɕəːj˨˩',
      saigon: 'ʈəːj˨˩',
      jing: null,
    })
  })
})

describe('nomIpa URL filter state', () => {
  test('validates variety IDs and round-trips through seriesFilters and seriesQuery', () => {
    expect(NOM_IPA_VARIETIES.map(v => v.id)).toEqual(['hanoi', 'saigon', 'jing'])
    expect(isNomIpaVariety('hanoi')).toBe(true)
    expect(isNomIpaVariety('saigon')).toBe(true)
    expect(isNomIpaVariety('jing')).toBe(true)
    expect(isNomIpaVariety('off')).toBe(true)
    expect(isNomIpaVariety('hue')).toBe(false)

    expect(seriesFilters('').nomIpa).toBe(DEFAULT_NOM_IPA_VARIETY)
    expect(seriesFilters('nom nom-ipa:saigon').nomIpa).toBe('saigon')
    expect(seriesFilters('nom nom-ipa:jing').nomIpa).toBe('jing')
    expect(seriesFilters('nom nom-ipa:off').nomIpa).toBe('off')
    expect(seriesFilters('nom nom-ipa:unknown').nomIpa).toBe(DEFAULT_NOM_IPA_VARIETY)

    expect(seriesQuery(seriesFilters('nom'))).toBe('nom')
    expect(seriesQuery(seriesFilters('nom nom-ipa:saigon'))).toBe('nom nom-ipa:saigon')
    expect(seriesQuery(seriesFilters('nom nom-ipa:jing'))).toBe('nom nom-ipa:jing')
    expect(seriesQuery(seriesFilters('nom nom-ipa:off'))).toBe('nom nom-ipa:off')
  })
})
