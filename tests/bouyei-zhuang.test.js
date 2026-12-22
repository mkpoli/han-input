import { describe, expect, test } from 'bun:test'
import {
  FINAL_TABLE,
  INITIAL_TABLE,
  SCHEMES,
  TONE_TABLE,
  bouyeiToIpa,
  convertBetween,
  convertBouyeiToZhuang,
  convertOldZhuangToZhuang,
  convertText,
  convertZhuangToBouyei,
  convertZhuangToOldZhuang,
  oldZhuangToIpa,
  parseBouyeiSyllable,
  parseIpaSyllable,
  parseOldZhuangSyllable,
  parseTayNungSyllable,
  parseZhuangSyllable,
  tayNungToIpa,
  traditionReadingIpa,
  zhuangToIpa,
} from '../src/bouyei-zhuang.js'

describe('syllable parsers', () => {
  test('parses Bouyei native open, checked, and loanword syllables', () => {
    expect(parseBouyeiSyllable('ndaml')).toMatchObject({ initial: 'nd', final: 'am', tone: 1, checked: false })
    expect(parseBouyeiSyllable('dabt')).toMatchObject({ initial: 'd', final: 'ab', tone: 7, checked: true })
    expect(parseBouyeiSyllable('dab')).toMatchObject({ initial: 'd', final: 'ab', tone: 8, checked: true })
    expect(parseBouyeiSyllable('dagt')).toMatchObject({ initial: 'd', final: 'ag', tone: 7, checked: true })
    expect(parseBouyeiSyllable('qyaix')).toMatchObject({ initial: 'qy', final: 'ai', tone: 4, checked: false })
    expect(parseBouyeiSyllable('paoy')).toMatchObject({
      initial: 'p', final: 'ao', tone: 6, loanwordInitial: true, loanwordFinal: true, loanwordTone: true,
    })
    expect(parseBouyeiSyllable('slaal')).toBeNull() // open /a/ is written `a`, not `aa`
    expect(parseBouyeiSyllable('slal')).toMatchObject({ initial: 'sl', final: 'a', tone: 1, dialectInitial: true })
    expect(parseBouyeiSyllable('ndam')).toBeNull() // missing tone letter in Bouyei
  })

  test('parses New Zhuang open, checked, and nasal-coda syllables', () => {
    expect(parseZhuangSyllable('ndaem')).toMatchObject({ initial: 'nd', final: 'aem', tone: 1, checked: false })
    expect(parseZhuangSyllable('mwngz')).toMatchObject({ initial: 'm', final: 'wng', tone: 2, checked: false })
    expect(parseZhuangSyllable('daep')).toMatchObject({ initial: 'd', final: 'aeb', tone: 7, checked: true })
    expect(parseZhuangSyllable('daeb')).toMatchObject({ initial: 'd', final: 'aeb', tone: 8, checked: true })
    expect(parseZhuangSyllable('cuengh')).toMatchObject({ initial: 'c', final: 'ueng', tone: 6, checked: false })
    expect(parseZhuangSyllable('ngvaeng')).toMatchObject({ initial: 'ngv', final: 'aeng', tone: 1, checked: false })
    expect(parseZhuangSyllable('ndaml')).toBeNull() // -l is not a Zhuang tone letter
    expect(parseZhuangSyllable('oe')).toBeNull() // oe cannot stand alone in Zhuang
  })
})

describe('regular tone correspondences', () => {
  test('converts tones 1–6 between Bouyei and New Zhuang', () => {
    expect(convertBouyeiToZhuang('nal naz nac nax nas nah').text).toBe('na naz naj nax naq nah')
    expect(convertZhuangToBouyei('na naz naj nax naq nah').text).toBe('nal naz nac nax nas nah')
  })

  test('converts checked tones 7 and 8 (-p/-t/-k <-> -bt/-dt/-gt, -b/-d/-g <-> -b/-d/-g)', () => {
    expect(convertZhuangToBouyei('daep dap haet hat daek').text).toBe('dabt daabt hadt haadt dagt')
    expect(convertBouyeiToZhuang('dabt daabt hadt haadt dagt').text).toBe('daep dap haet hat daek')
    expect(convertZhuangToBouyei('daeb dab haed had daeg').text).toBe('dab daab had haad dag')
    expect(convertBouyeiToZhuang('dab daab had haad dag').text).toBe('daeb dab haed had daeg')
  })
})

describe('vowel length and final correspondences', () => {
  test('keeps open a and o single in both orthographies', () => {
    expect(convertZhuangToBouyei('na mo gvaq dah').text).toBe('nal mol gvas dah')
    expect(convertBouyeiToZhuang('nal mol gvas dah').text).toBe('na mo gvaq dah')
  })

  test('maps a/ae <-> aa/a, o/oe <-> oo/o, e <-> ee, w <-> e', () => {
    expect(convertZhuangToBouyei('son soen daem dam mez mwngz').text).toBe('soonl sonl daml daaml meez mengz')
    expect(convertBouyeiToZhuang('soonl sonl daml daaml meez mengz').text).toBe('son soen daem dam mez mwngz')
  })

  test('maps diphthongs without confusing ae/aw/ai/ei/wi', () => {
    // Zhuang ai=/aːi/, ae=/ai/, aw=/aɯ/, wi=/ɯi/ <-> Bouyei aai, ai, ae, ei
    expect(convertZhuangToBouyei('bai bae baw bwi bau baeu beu biu boi').text)
      .toBe('baail bail bael beil baaul baul beeul biul boil')
    expect(convertBouyeiToZhuang('baail bail bael beil baaul baul beeul biul boil').text)
      .toBe('bai bae baw bwi bau baeu beu biu boi')
  })

  test('maps high-vowel glides ie/ue/wen <-> ia/ua/ean and short i/u/wn/wng', () => {
    expect(convertZhuangToBouyei('biengz cuengh dwen hwnj fwngz').text)
      .toBe('biangz xuangh deanl henc fengz')
    expect(convertBouyeiToZhuang('biangz xuangh deanl henc fengz').text)
      .toBe('biengz cuengh dwen hwnj fwngz')
  })

  test('converts attested cognate examples accurately', () => {
    expect(convertBouyeiToZhuang('ndaml ramx raanz mengz').text).toBe('ndaem raemx ranz mwngz')
    expect(convertZhuangToBouyei('ndaem raemx ranz mwngz').text).toBe('ndaml ramx raanz mengz')
    expect(convertZhuangToBouyei('Sawcuengh banhaet byagaq').text).toBe('Saelxuangh baanlhadt byalgas')
    expect(convertBouyeiToZhuang('Saelxuangh baanlhadt byalgas').text).toBe('Sawcuengh banhaet byagaq')
    expect(convertBouyeiToZhuang('Sel mol').text).toBe('Sw mo')
  })
})

describe('initial correspondences and caveats', () => {
  test('maps c <-> x and gy <-> j', () => {
    expect(convertZhuangToBouyei('cang gyang').text).toBe('xaangl jaangl')
    expect(convertBouyeiToZhuang('xaangl jaangl').text).toBe('cang gyang')
  })

  test('maps Bouyei qv/qy to Zhuang v/y and caveats Zhuang v/y in tones 1, 4, 5, and 7', () => {
    const b2z = convertBouyeiToZhuang('qyaix qvanl')
    expect(b2z.text).toBe('yaex vaen')
    expect(b2z.flagged).toBe(0)

    const glottal = convertZhuangToBouyei('vaen yaex vaq yaep')
    expect(glottal.text).toBe('vanl yaix vas yabt')
    expect(glottal.caveats).toBe(4)
    expect(glottal.issues[0]).toMatchObject({ status: 'caveat', reasons: ['glottal-initial'], alternative: 'qvanl' })
    expect(glottal.issues[1]).toMatchObject({ status: 'caveat', reasons: ['glottal-initial'], alternative: 'qyaix' })
    expect(glottal.issues[2]).toMatchObject({ status: 'caveat', reasons: ['glottal-initial'], alternative: 'qvas' })
    expect(glottal.issues[3]).toMatchObject({ status: 'caveat', reasons: ['glottal-initial'], alternative: 'qyabt' })

    const nonGlottal = convertZhuangToBouyei('yaz yaj vah')
    expect(nonGlottal.text).toBe('yaz yac vah')
    expect(nonGlottal.caveats).toBe(0)
  })
})

describe('flagged irregular, dialectal, and loanword forms', () => {
  test('flags Bouyei Mandarin loanword initials, finals, and tones without guessing', () => {
    const res = convertBouyeiToZhuang('paoy taol zaangq')
    expect(res.text).toBe('paoy taol zaangq')
    expect(res.flagged).toBe(3)
    expect(res.converted).toBe(0)
    expect(res.issues[0].reasons).toContain('loanword-initial')
    expect(res.issues[0].reasons).toContain('loanword-final')
    expect(res.issues[0].reasons).toContain('loanword-tone')
  })

  test('flags Bouyei dialect-only initials sl and hr', () => {
    const res = convertBouyeiToZhuang('slal hranl')
    expect(res.text).toBe('slal hranl')
    expect(res.flagged).toBe(2)
    expect(res.issues.every(i => i.reasons.includes('dialect-initial'))).toBe(true)
  })

  test('flags Bouyei-only native finals ie, ue, ea, eam, eang, eab, eabt', () => {
    const res = convertBouyeiToZhuang('biel duex meal deaml leangz deabt')
    expect(res.text).toBe('biel duex meal deaml leangz deabt')
    expect(res.flagged).toBe(6)
    expect(res.issues.every(i => i.reasons.includes('bouyei-only-final'))).toBe(true)
  })

  test('flags Zhuang-only native finals ei, ui, ou and long-vowel velar checked finals', () => {
    const res = convertZhuangToBouyei('ndei bui boux dak hag gok log biek gueg')
    expect(res.text).toBe('ndei bui boux dak hag gok log biek gueg')
    expect(res.flagged).toBe(9)
    expect(res.issues.every(i => i.reasons.includes('zhuang-only-final'))).toBe(true)
  })

  test('flags unparseable words and preserves surrounding punctuation and CJK', () => {
    const res = convertBouyeiToZhuang('黑：ndaml，水：ramx (unknown: xyz).')
    expect(res.text).toBe('黑：ndaem，水：raemx (unknown: xyz).')
    expect(res.converted).toBe(2)
    expect(res.flagged).toBe(2)
    expect(res.issues.some(i => i.word === 'xyz' && i.reasons.includes('unparsed'))).toBe(true)
  })
})

describe('polysyllabic words, apostrophes, and casing', () => {
  test('segments polysyllabic words and preserves capitalization', () => {
    expect(convertBouyeiToZhuang('Buxqyaix').text).toBe('Buxyaex')
    expect(convertBouyeiToZhuang('NDAML').text).toBe('NDAEM')
    expect(convertZhuangToBouyei('SAWCUENGH').text).toBe('SAELXUANGH')
  })

  test('preserves explicit apostrophes and follows Article 7 boundary rules', () => {
    expect(convertZhuangToBouyei("bya'gaq").text).toBe("byal'gas")
    // Article 7: two consonants between vowels split 1+1 (bigvaq -> big+vaq, banda -> ban+da)
    expect(convertZhuangToBouyei('bigvaq').text).toBe('bigvas')
    expect(convertZhuangToBouyei("bi'gvaq").text).toBe("bil'gvas")
    expect(convertZhuangToBouyei('banda').text).toBe('baanldal')
    // Reverse: Bouyei bil+gvas -> Zhuang bi'gvaq (apostrophe inserted so it does not parse as big+vaq)
    expect(convertBouyeiToZhuang('bilgvas').text).toBe("bi'gvaq")
    // Bouyei nal + aangh -> Zhuang na + angh would merge into nangh without apostrophe
    expect(convertBouyeiToZhuang("nal'aangh").text).toBe("na'angh")
    expect(convertBouyeiToZhuang('nalaangh').text).toBe("na'angh")
  })

  test('counts ambiguous-split caveats and scales linearly on long words', () => {
    const amb = convertZhuangToBouyei('goien')
    expect(amb.caveats).toBeGreaterThan(0)
    expect(amb.issues.some(i => i.reasons.includes('ambiguous-split'))).toBe(true)

    const start = performance.now()
    const longRes = convertBouyeiToZhuang('nal'.repeat(2000))
    const elapsed = performance.now() - start
    expect(longRes.converted).toBe(2000)
    expect(elapsed).toBeLessThan(200)
  })
})

describe('exhaustive round-trip over regular inventory', () => {
  const regularInitials = ['b', 'mb', 'm', 'f', 'd', 'nd', 'n', 's', 'l', 'g', 'gv', 'ng', 'ngv', 'h', 'r', 'c', 'gy', 'ny', 'by', 'my', '']
  const sampleZhuangOpen = ['a', 'o', 'e', 'i', 'u', 'w', 'ai', 'ae', 'oi', 'wi', 'au', 'aeu', 'eu', 'iu', 'aw', 'am', 'aem', 'om', 'oem', 'em', 'iem', 'im', 'uem', 'um', 'wen', 'wn', 'wng']
  const sampleZhuangChecked = ['ap', 'aep', 'op', 'oep', 'ep', 'iep', 'ip', 'uep', 'up', 'at', 'aet', 'wet', 'wt', 'aek', 'oek', 'ek', 'ik', 'uk', 'wk', 'ab', 'aeb', 'ad', 'aed', 'aeg', 'oeg', 'eg', 'ig', 'ug', 'wg']

  test('every regular Zhuang open syllable round-trips through Bouyei unchanged', () => {
    for (const ini of regularInitials) {
      for (const fin of sampleZhuangOpen) {
        for (const tone of ['', 'z', 'j', 'x', 'q', 'h']) {
          const z = ini + fin + tone
          const b = convertZhuangToBouyei(z)
          expect(b.flagged, z).toBe(0)
          const back = convertBouyeiToZhuang(b.text)
          expect(back.flagged, `${z} -> ${b.text}`).toBe(0)
          expect(back.text, `${z} -> ${b.text}`).toBe(z)
        }
      }
    }
  })

  test('every regular Zhuang checked syllable round-trips through Bouyei unchanged', () => {
    for (const ini of regularInitials) {
      for (const fin of sampleZhuangChecked) {
        const z = ini + fin
        const b = convertZhuangToBouyei(z)
        expect(b.flagged, z).toBe(0)
        const back = convertBouyeiToZhuang(b.text)
        expect(back.flagged, `${z} -> ${b.text}`).toBe(0)
        expect(back.text, `${z} -> ${b.text}`).toBe(z)
      }
    }
  })

  test('exports complete reference tables for UI rendering', () => {
    expect(TONE_TABLE.length).toBe(8)
    expect(INITIAL_TABLE.length).toBe(24)
    expect(FINAL_TABLE.length).toBeGreaterThanOrEqual(20)
    expect(convertText('', 'bouyei-to-zhuang').text).toBe('')
  })
})

describe('Standard Zhuang and Bouyei orthography to IPA', () => {
  test('transcribes 1982 Standard Zhuang (Wuming) smooth and checked syllables', () => {
    expect(zhuangToIpa('son')).toBe('θoːn˨˦')
    expect(zhuangToIpa('mwngz')).toBe('mɯŋ˧˩')
    expect(zhuangToIpa('hwnj')).toBe('hɯn˥')
    expect(zhuangToIpa('max')).toBe('maː˦˨')
    expect(zhuangToIpa('gvaq')).toBe('kʷaː˧˥')
    expect(zhuangToIpa('dah')).toBe('taː˧')
    expect(zhuangToIpa('mbwn')).toBe('ɓɯn˨˦')
    expect(zhuangToIpa('ndaem')).toBe('ɗam˨˦')
    expect(zhuangToIpa('roengz')).toBe('ɣoŋ˧˩')
    expect(zhuangToIpa('rongz')).toBe('ɣoːŋ˧˩')
    expect(zhuangToIpa('a')).toBe('ʔaː˨˦')
    expect(zhuangToIpa('baek')).toBe('pak̚˥')
    expect(zhuangToIpa('bak')).toBe('paːk̚˧˥')
    expect(zhuangToIpa('bag')).toBe('paːk̚˧')
    expect(zhuangToIpa('-boux')).toBeNull()
    expect(zhuangToIpa('dcae')).toBeNull()
  })

  test('transcribes 1985 Standard Bouyei (Wangmo) native syllables and omits loanword finals', () => {
    expect(bouyeiToIpa('mal')).toBe('ma˨˦')
    expect(bouyeiToIpa('maz')).toBe('ma˩˩')
    expect(bouyeiToIpa('mac')).toBe('ma˥˧')
    expect(bouyeiToIpa('max')).toBe('ma˧˩')
    expect(bouyeiToIpa('mas')).toBe('ma˧˥')
    expect(bouyeiToIpa('meeh')).toBe('me˧˧')
    expect(bouyeiToIpa('ndaml')).toBe('ɗam˨˦')
    expect(bouyeiToIpa('anl')).toBe('ʔan˨˦')
    expect(bouyeiToIpa('hanx')).toBe('xan˧˩')
    expect(bouyeiToIpa('baabt')).toBe('paːp̚˧˥')
    expect(bouyeiToIpa('baab')).toBe('paːp̚˧˧')
    expect(bouyeiToIpa('qyal')).toBe('ˀja˨˦')
    expect(bouyeiToIpa('gaol')).toBeNull()
    expect(bouyeiToIpa('invalid')).toBeNull()
  })

  test('dispatches by tradition or doculect code and returns null for other traditions', () => {
    expect(traditionReadingIpa('zhuang', 'loengx')).toBe('loŋ˦˨')
    expect(traditionReadingIpa('za', 'loengz')).toBe('loŋ˧˩')
    expect(traditionReadingIpa('old-zhuang', 'lɵŋч')).toBe('loŋ˦˨')
    expect(traditionReadingIpa('zhuang', 'mɯŋƨ')).toBe('mɯŋ˧˩')
    expect(traditionReadingIpa('bouyei', 'anl')).toBe('ʔan˨˦')
    expect(traditionReadingIpa('pcc', 'anz')).toBe('ʔan˩˩')
    expect(traditionReadingIpa('布依語', 'hanx')).toBe('xan˧˩')
    expect(traditionReadingIpa('tay-nung', 'slam')).toBe('ɬaːm˧')
    expect(traditionReadingIpa('tyz', 'mạ')).toBe('maː˧˨ˀ')
    expect(traditionReadingIpa('nom', 'lòng')).toBeNull()
    expect(traditionReadingIpa('ja-kun', 'masa')).toBeNull()
  })
})

describe('Old Zhuang (1957 / Bouyei–Zhuang Alliance) conversion', () => {
  test('parses Old Zhuang initials, special vowels, and tone letters including ɜ/ǝ aliases', () => {
    expect(parseOldZhuangSyllable('ƌəm')).toMatchObject({ initial: 'ƌ', final: 'əm', tone: 1, checked: false })
    expect(parseOldZhuangSyllable('ƃɯn')).toMatchObject({ initial: 'ƃ', final: 'ɯn', tone: 1, checked: false })
    expect(parseOldZhuangSyllable('ŋɵnƨ')).toMatchObject({ initial: 'ŋ', final: 'ɵn', tone: 2, checked: false })
    expect(parseOldZhuangSyllable('hɯnз')).toMatchObject({ initial: 'h', final: 'ɯn', tone: 3, checked: false })
    expect(parseOldZhuangSyllable('hɯnɜ')).toMatchObject({ initial: 'h', final: 'ɯn', tone: 3, checked: false })
    expect(parseOldZhuangSyllable('rǝmч')).toMatchObject({ initial: 'r', final: 'əm', tone: 4, checked: false })
    expect(parseOldZhuangSyllable('gvaƽ')).toMatchObject({ initial: 'gv', final: 'a', tone: 5, checked: false })
    expect(parseOldZhuangSyllable('daƅ')).toMatchObject({ initial: 'd', final: 'a', tone: 6, checked: false })
    expect(parseOldZhuangSyllable('dəp')).toMatchObject({ initial: 'd', final: 'əb', tone: 7, checked: true })
    expect(parseOldZhuangSyllable('dəb')).toMatchObject({ initial: 'd', final: 'əb', tone: 8, checked: true })
    expect(parseOldZhuangSyllable('ndaem')).toBeNull()
  })

  test('converts attested 1957 Old Zhuang sentences and words accurately to 1982 New Zhuang and Bouyei', () => {
    // 6-tone mnemonic
    expect(convertOldZhuangToZhuang('Son mɯŋƨ hɯnз maч gvaƽ daƅ').text)
      .toBe('Son mwngz hwnj max gvaq dah')
    expect(convertZhuangToOldZhuang('Son mwngz hwnj max gvaq dah').text)
      .toBe('Son mɯŋƨ hɯnз maч gvaƽ daƅ')

    // Special diphthong mappings: əi <-> ae, əɯ <-> aw
    expect(convertOldZhuangToZhuang('Səɯcueŋƅ bəi bəu bəɯ ƌəm rəmч ranƨ ləbbənƨ').text)
      .toBe('Sawcuengh bae baeu baw ndaem raemx ranz laebbaenz')
    expect(convertZhuangToOldZhuang('Sawcuengh bae baeu baw ndaem raemx ranz laebbaenz').text)
      .toBe('Səɯcueŋƅ bəi bəu bəɯ ƌəm rəmч ranƨ ləbbənƨ')

    // UDHR Article 1 excerpt
    expect(convertOldZhuangToZhuang('Bouч bouч ma dəŋƨ laзƃɯn couƅ miƨ cɯyouƨ, biŋƨdəŋз').text)
      .toBe('Boux boux ma daengz lajmbwn couh miz cwyouz, bingzdaengj')

    // Old Zhuang <-> Bouyei
    expect(convertBetween('Səɯcueŋƅ ƌəm rəmч ranƨ mɯŋƨ', 'old-zhuang', 'bouyei').text)
      .toBe('Saelxuangh ndaml ramx raanz mengz')
    expect(convertBetween('Saelxuangh ndaml ramx raanz mengz', 'bouyei', 'old-zhuang').text)
      .toBe('Səɯcueŋƅ ƌəm rəmч ranƨ mɯŋƨ')
  })

  test('exhaustive round-trip between 1957 Old Zhuang and 1982 New Zhuang', () => {
    const initials = ['b', 'mb', 'm', 'f', 'v', 'd', 'nd', 'n', 's', 'l', 'g', 'gv', 'ng', 'ngv', 'h', 'r', 'c', 'gy', 'ny', 'y', 'by', 'my', '']
    const openFinals = ['a', 'o', 'e', 'i', 'u', 'w', 'ai', 'ae', 'ei', 'oi', 'ui', 'wi', 'au', 'aeu', 'eu', 'iu', 'ou', 'aw', 'am', 'aem', 'om', 'oem', 'em', 'iem', 'im', 'uem', 'um', 'wen', 'wn', 'wng']
    const checkedFinals = ['ap', 'aep', 'op', 'oep', 'ep', 'iep', 'ip', 'uep', 'up', 'at', 'aet', 'wet', 'wt', 'ak', 'aek', 'ok', 'oek', 'ek', 'iek', 'ik', 'uek', 'uk', 'wk', 'ab', 'aeb', 'ad', 'aed', 'ag', 'aeg', 'wg']

    for (const ini of initials) {
      for (const fin of openFinals) {
        for (const tone of ['', 'z', 'j', 'x', 'q', 'h']) {
          const z = ini + fin + tone
          const o = convertZhuangToOldZhuang(z)
          expect(o.flagged, z).toBe(0)
          const back = convertOldZhuangToZhuang(o.text)
          expect(back.flagged, `${z} -> ${o.text}`).toBe(0)
          expect(back.text, `${z} -> ${o.text}`).toBe(z)
        }
      }
      for (const fin of checkedFinals) {
        const z = ini + fin
        const o = convertZhuangToOldZhuang(z)
        expect(o.flagged, z).toBe(0)
        const back = convertOldZhuangToZhuang(o.text)
        expect(back.flagged, `${z} -> ${o.text}`).toBe(0)
        expect(back.text, `${z} -> ${o.text}`).toBe(z)
      }
    }
  })

  test('transcribes Old Zhuang to identical Wuming IPA as New Zhuang', () => {
    expect(oldZhuangToIpa('mɯŋƨ')).toBe('mɯŋ˧˩')
    expect(oldZhuangToIpa('ƌəm')).toBe('ɗam˨˦')
    expect(oldZhuangToIpa('hɯnз')).toBe('hɯn˥')
    expect(oldZhuangToIpa('gvaƽ')).toBe('kʷaː˧˥')
    expect(oldZhuangToIpa('daƅ')).toBe('taː˧')
    expect(convertBetween('Səɯcueŋƅ', 'old-zhuang', 'ipa').text).toBe('θaɯ˨˦ ɕuːŋ˧')
  })
})

describe('Tày–Nùng Quốc ngữ (1961) parsing, IPA, and multi-way conversion', () => {
  test('parses 1961 Tày–Nùng syllables across all 6 smooth and 2 checked tones', () => {
    expect(parseTayNungSyllable('ma')).toMatchObject({ initial: 'm', final: 'a', tone: 1, checked: false })
    expect(parseTayNungSyllable('mà')).toMatchObject({ initial: 'm', final: 'a', tone: 2, checked: false })
    expect(parseTayNungSyllable('hả')).toMatchObject({ initial: 'h', final: 'a', tone: 3, checked: false })
    expect(parseTayNungSyllable('mạ')).toMatchObject({ initial: 'm', final: 'a', tone: 4, checked: false })
    expect(parseTayNungSyllable('slí')).toMatchObject({ initial: 'sl', final: 'i', tone: 5, checked: false })
    expect(parseTayNungSyllable('ta\u0331')).toMatchObject({ initial: 't', final: 'a', tone: 6, checked: false })
    // Checked tone 7: both 1961 unmarked and modern acute-marked
    expect(parseTayNungSyllable('pac')).toMatchObject({ initial: 'p', final: 'ac', tone: 7, checked: true })
    expect(parseTayNungSyllable('pác')).toMatchObject({ initial: 'p', final: 'ac', tone: 7, checked: true })
    expect(parseTayNungSyllable('bjoóc')).toMatchObject({ initial: 'bj', final: 'ooc', tone: 7, checked: true })
    expect(parseTayNungSyllable('mjạc')).toMatchObject({ initial: 'mj', final: 'ac', tone: 8, checked: true })
    // Vietnamese loanword tone (tilde) & initial (g, tr)
    expect(parseTayNungSyllable('mã')).toMatchObject({ loanwordTone: true })
    expect(parseTayNungSyllable('gương')).toMatchObject({ initial: 'g', loanwordInitial: true })
  })

  test('transcribes Tày–Nùng syllables into IPA accurately', () => {
    expect(tayNungToIpa('ma')).toBe('maː˧')
    expect(tayNungToIpa('mà')).toBe('maː˧˨')
    expect(tayNungToIpa('hả')).toBe('haː˨˩˧')
    expect(tayNungToIpa('mạ')).toBe('maː˧˨ˀ')
    expect(tayNungToIpa('slí')).toBe('ɬiː˧˥')
    expect(tayNungToIpa('ta\u0331')).toBe('taː˩')
    expect(tayNungToIpa('slam')).toBe('ɬaːm˧')
    expect(tayNungToIpa('pja')).toBe('pʲaː˧')
    expect(tayNungToIpa('phja')).toBe('pʰʲaː˧')
    expect(tayNungToIpa('bjoóc')).toBe('ɓʲɔːk̚˧˥')
    expect(tayNungToIpa('nặm')).toBe('nam˧˨ˀ')
    expect(tayNungToIpa('bươn')).toBe('ɓɯən˧')
    expect(tayNungToIpa('gương')).toBeNull() // Vietnamese loanword initial
  })

  test('converts regular Tày–Nùng <-> New Zhuang, Old Zhuang, and Bouyei with honest caveats and flags', () => {
    expect(convertBetween('ma mà hả mạ ta\u0331 pja pi nhả nặm cáy bươn rườn', 'tay-nung', 'zhuang').text)
      .toBe('ma maz haj max dah bya bi nyaj naemx gaeq mbwen rwenz')
    expect(convertBetween('ma mà hả mạ ta\u0331 pja pi nhả', 'tay-nung', 'old-zhuang').text)
      .toBe('ma maƨ haз maч daƅ bya bi nyaз')
    expect(convertBetween('ma mà hả mạ ta\u0331 pja pi nhả', 'tay-nung', 'bouyei').text)
      .toBe('mal maz hac max dah byal bil nyac')

    // sl / x -> s with caveat; reverse s -> sl with alternative x
    const slRes = convertBetween('slam slí', 'tay-nung', 'zhuang')
    expect(slRes.text).toBe('sam siq')
    expect(slRes.caveats).toBe(2)
    expect(slRes.issues[0].reasons).toContain('taynung-s-split')

    const sRev = convertBetween('sam', 'zhuang', 'tay-nung')
    expect(sRev.text).toBe('slam')
    expect(sRev.issues[0].alternative).toBe('xam')

    // Front-vowel spelling rules: g -> k before i/e/ê, c otherwise; gv -> qu; ng -> ngh before i/e/ê
    expect(convertBetween('ga gi gvaq ngaz ngi', 'zhuang', 'tay-nung').text)
      .toBe('ca ki quá ngà nghi')

    // Tày-Nùng-only initials (ph, th, kh, bj, phj) and finals (ơ, â-) are flagged rather than guessed
    const flagged = convertBetween('phja tha khao bjoóc bân nớ', 'tay-nung', 'zhuang')
    expect(flagged.flagged).toBe(6)
    expect(flagged.converted).toBe(0)
    expect(flagged.issues.some(i => i.syllable === 'phja' && i.reasons.includes('taynung-only-initial'))).toBe(true)
    expect(flagged.issues.some(i => i.syllable === 'nớ' && i.reasons.includes('taynung-only-final'))).toBe(true)

    // Zhuang-only initials (gy, ngv) are flagged when targeting Tày-Nùng
    const zOnly = convertBetween('gyang ngvaeng', 'zhuang', 'tay-nung')
    expect(zOnly.flagged).toBe(2)
    expect(zOnly.issues.every(i => i.reasons.includes('zhuang-only-initial'))).toBe(true)

    // Direct Bouyei <-> Tày-Nùng shared diphthongs (ie/ue/ea/eam/eang/eab <-> ia/ua/ưa/ươm/ương/ươp)
    expect(convertBetween('mìa tua mừa mường ngườm', 'tay-nung', 'bouyei').text)
      .toBe('miez duel meaz meangz ngeamz')
    expect(convertBetween('miez duel meaz meangz ngeamz', 'bouyei', 'tay-nung').text)
      .toBe('mìa tua mừa mường ngườm')
  })
})

describe('IPA multi-way conversion', () => {
  test('converts orthographies to IPA running text and back from IPA (Chao letters and digits)', () => {
    const zIpa = convertBetween('Son mwngz hwnj max gvaq dah', 'zhuang', 'ipa')
    expect(zIpa.text).toBe('θoːn˨˦ mɯŋ˧˩ hɯn˥ maː˦˨ kʷaː˧˥ taː˧')
    expect(zIpa.flagged).toBe(0)

    // Round-trip IPA -> New Zhuang, Old Zhuang, Bouyei
    expect(convertBetween(zIpa.text, 'ipa', 'zhuang').text).toBe('son mwngz hwnj max gvaq dah')
    expect(convertBetween(zIpa.text, 'ipa', 'old-zhuang').text).toBe('son mɯŋƨ hɯnз maч gvaƽ daƅ')
    expect(convertBetween(zIpa.text, 'ipa', 'bouyei').text).toBe('soonl mengz henc max gvas dah')

    // Numeric Chao tone digits and brackets accepted
    expect(parseIpaSyllable('[θoːn24]', 'zhuang')).toMatchObject({ initial: 's', final: 'on', tone: 1 })
    expect(convertBetween('[ɗam24] [ɣam42]', 'ipa', 'zhuang').text).toBe('[ndaem] [raemx]')

    // Bouyei IPA -> Bouyei & Zhuang
    const bIpa = convertBetween('ndaml ramx raanz mengz', 'bouyei', 'ipa')
    expect(bIpa.text).toBe('ɗam˨˦ zam˧˩ zaːn˩˩ mɯŋ˩˩')
    expect(convertBetween(bIpa.text, 'ipa', 'bouyei').text).toBe('ndaml ramx raanz mengz')

    // Tày-Nùng IPA -> Tày-Nùng
    const tIpa = convertBetween('slam pja nhả nặm ta\u0331', 'tay-nung', 'ipa')
    expect(tIpa.text).toBe('ɬaːm˧ pʲaː˧ ɲaː˨˩˧ nam˧˨ˀ taː˩')
    expect(convertBetween(tIpa.text, 'ipa', 'tay-nung').text).toBe('slam pja nhả nặm ta\u0331')

    expect(SCHEMES.map(s => s.id)).toEqual(['old-zhuang', 'bouyei', 'zhuang', 'tay-nung', 'ipa'])
  })
})
