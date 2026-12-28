<script>
  // The dictionary in six columns. A word with readings by place has one line for each initial, with the phonetics
  // and characters that go with it; the characters without a place stand on a line whose place cells are empty.
  import { AREAS, PLACES } from '../../scripts/sources/sawndip-places.mjs'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import SawndipMap from './SawndipMap.svelte'
  import Tip from './Tip.svelte'

  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedPhonetic} PlacedPhonetic */
  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedLine} PlacedLine */
  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedSense} PlacedSense */
  /** @typedef {import('../lib/sawndip.js').SawndipForm} SawndipForm */
  /** @typedef {import('../lib/sawndip.js').SawndipEntry} SawndipEntry */
  /** `character` draws one character, `meaning` and `rest` give the meanings of a word and its characters without a place.
   * @type {{ rows: SawndipEntry[], ipaOf: (word: string) => string, unplaced: (row: SawndipEntry) => SawndipForm[],
   *   character: import('svelte').Snippet<[SawndipForm, SawndipEntry]>, meaning: import('svelte').Snippet<[SawndipEntry]>, rest: import('svelte').Snippet<[SawndipEntry]> }} */
  const { rows, ipaOf, unplaced, character, meaning, rest } = $props()

  let mapped = $state.raw(/** @type {{ sense: PlacedSense, row: SawndipEntry } | null} */ (null))
  const han = $derived(i18n.locale === 'zh-Hans' ? 'hans' : i18n.locale === 'en' ? 'en' : 'zh')
  const comma = $derived(han === 'en' ? ', ' : '、')
  const stop = $derived(han === 'en' ? '; ' : '；')
  const colon = $derived(han === 'en' ? ': ' : '：')
  /** @param {string[]} places */
  const namesOf = places => places.map(id => PLACES[id][han]).join(comma)
  /** The readings of a line by vernacular, in the order of AREAS. @param {PlacedLine} line */
  const areasOf = line => Object.entries(AREAS).flatMap(([id, area]) => {
    const readings = line.readings.flatMap(([form, places]) => {
      const here = places.filter(place => PLACES[place].area === id)
      return here.length ? [{ form, here }] : []
    })
    return readings.length ? [{ id, area, readings }] : []
  })
  /** A reading cut into its sounds and tone numbers. @param {string} text */
  const pieces = text => text.split(/(\d+′?)/).filter(Boolean)
  /** @param {string} key */
  const soundOf = key => (key.startsWith('-') ? key : `${key}-`)
  /** @param {PlacedLine} line */
  const headOf = line => (line.at[0].startsWith('-') ? t('sawndip.ending', { sounds: line.at.join(' ') }) : line.at.map(soundOf).join(' '))
  /** The places of a line: by name when they are few, else by their sound. @param {PlacedLine} line */
  function placesOf(line) {
    const places = line.readings.flatMap(([, at]) => at)
    return places.length <= 2 ? namesOf(places) : t('sawndip.placesWith', { sounds: line.at.map(soundOf).join(' ') })
  }
  /** The characters without a place close the group of a word with one meaning, and stand by themselves otherwise. @param {SawndipEntry} row */
  const closes = row => row.senses?.length === 1 && (unplaced(row).length > 0 || !!row.wuming)
  const GREGERSON = 'Gregerson & Edmondson 1998'

  /** Phonetics with the same verdict stand together. @param {PlacedLine} line */
  function verdicts(line) {
    /** @type {Map<string, PlacedPhonetic[]>} */
    const groups = new Map()
    for (const item of line.by) {
      const key = JSON.stringify([item.unsure, item.off, item.open])
      groups.set(key, [...groups.get(key) ?? [], item])
    }
    return [...groups.values()]
  }
</script>

{#snippet reading(/** @type {string} */ text)}<span class="reading" lang="und-fonipa">{#each pieces(text) as piece}{#if /^\d/.test(piece)}<sup>{piece}</sup>{:else}{piece}{/if}{/each}</span>{/snippet}
{#snippet branch(/** @type {boolean} */ north, /** @type {string} */ name, /** @type {string | undefined} */ note)}{@const text = `${t(north ? 'sawndip.north' : 'sawndip.south')}·${name}`}<span class="branch">{#if note}<Tip {note}>{text}</Tip>{:else}{text}{/if}</span>{' '}{/snippet}
{#snippet known(/** @type {string[]} */ list, /** @type {SawndipEntry} */ row)}{#each list as form (form)}{@render character(row.forms.find(item => item.form === form) ?? { form, sources: [] }, row)}{/each}{/snippet}
{#snippet mappedCharacters(/** @type {string[]} */ list)}{#if mapped}{@render known(list, mapped.row)}{/if}{/snippet}
{#snippet others(/** @type {SawndipEntry} */ row)}{@const ipa = ipaOf(row.word)}
  <td role="cell" class:none={!ipa && !row.wuming}>{#if ipa}<span class="branch">{t('sawndip.standard')}</span> <span class="reading" lang="za-fonipa">{ipa}</span>{:else if !row.wuming}—{/if}{#each row.wuming ?? [] as item (item.sound)}<span class="area"><Tip note={t('sawndip.wumingNote', { tone: t(`sawndip.tone${item.tone}`), page: item.page })}><span class="branch">{t('sawndip.matou')}</span> {@render reading(`${item.sound}${item.tone}`)}</Tip>{' '}<span lang="zh-Hant">{item.zh}</span></span>{/each}</td>
  <td role="cell" class="none">—</td><td role="cell" class="none">—</td>
  <td role="cell" class="chars">{@render rest(row)}</td>
{/snippet}
{#snippet abroad(/** @type {string} */ name, /** @type {string} */ area, /** @type {string} */ source, /** @type {[string, [string, number]][]} */ list, /** @type {string | undefined} */ note)}
  <tr role="row"><th scope="row" role="rowheader">{#if note}<Tip {note}>{name}</Tip>{:else}{name}{/if}</th>
    <td role="cell"><span class="area"><span class="branch">{area}</span>{' '}{#each list as [place, [said, page]] (place)}<span class="item"><Tip note={`${source}, p. ${page}`}>{place}&nbsp;{@render reading(said)}</Tip></span>{' '}{/each}</span></td>
    <td role="cell" class="none">—</td><td role="cell" class="none">—</td><td role="cell" class="none">—</td></tr>
{/snippet}

<div class="space">
<table role="table" aria-label={t('sawndip.title')}>
  <thead role="rowgroup"><tr role="row">
    <th scope="col" role="columnheader">{t('sawndip.word')}</th>
    <th scope="col" role="columnheader">{t('sawndip.initial')}</th>
    <th scope="col" role="columnheader">{t('sawndip.readings')}</th>
    <th scope="col" role="columnheader">{t('sawndip.phonetic')}</th>
    <th scope="col" role="columnheader"><Tip note={t('sawndip.inferredHelp')}>{t('sawndip.where')}</Tip></th>
    <th scope="col" role="columnheader">{t('sawndip.local')}</th>
  </tr></thead>
  {#each rows as row (row.word)}
  {#each row.senses ?? [] as sense (sense.en)}
    <tbody role="rowgroup">
      {#each sense.lines as line, at (line.at.join())}
        <tr role="row">
          {#if !at}<th class="word" scope="rowgroup" role="rowheader" rowspan={sense.lines.length + [sense.kun, sense.bouyei, sense.giay, sense.tay, sense.jinlong ?? sense.haLang, sense.langSon, sense.caoLan, closes(row)].filter(Boolean).length}><button type="button" title={t('sawndip.map')} aria-haspopup="dialog" onclick={() => { mapped = { sense, row } }}><b>{sense[han]}</b> <span lang="za">{sense.word}</span></button>{#if closes(row)}<div class="more">{@render meaning(row)}</div>{/if}</th>{/if}
          <th scope="row" role="rowheader">{headOf(line)}</th>
          <td role="cell">{#each areasOf(line) as { id, area, readings } (id)}<span class="area">{@render branch(area.north, area[han], undefined)}{#each readings as { form, here } (form)}<span class="item">{#each here as place, at (place)}{at ? comma : ''}{#if PLACES[place].disputed}<Tip note={t('sawndip.disputedHelp')}>{PLACES[place][han]}</Tip>{:else if sense.pages?.[place]}<Tip note={`${t('sawndip.wangYuzhou')}, p. ${sense.pages[place]}`}>{PLACES[place][han]}</Tip>{:else}{PLACES[place][han]}{/if}{/each}&nbsp;{@render reading(form)}</span>{' '}{/each}</span>{:else}—{/each}</td>
          <td role="cell">{#each line.by as item (item.char)}<span class="item">{item.char}{colon}{#each item.said as [kind, variety, said] (kind)}<span class="said" title={variety}>{t(`sawndip.${kind}`)} {@render reading(said)}</span>{' '}{:else}—{/each}</span>{' '}{:else}<span class="none">—</span>{/each}</td>
          <td role="cell">{#each verdicts(line) as group (group[0].char)}{@const { off, open, unsure } = group[0]}
            <span class="verdict">{#if line.by.length > group.length}{group.map(item => item.char).join(comma)}{colon}{/if}{#if unsure}{t('sawndip.unsure')}{:else if off}{placesOf(line)}{stop}<span class="off">{t('sawndip.differs', { parts: off.map(part => t(`sawndip.part.${part}`)).join(comma) })}</span>{:else}<b class="fit">{placesOf(line)}</b>{/if}{#if open}{stop}{t('sawndip.open')}{/if}</span>
          {:else}<span class="none">—</span>{/each}</td>
          <td role="cell" class="chars">{#if line.by.length}{@render known(line.by.flatMap(item => item.forms), row)}{:else}<span class="none">—</span>{/if}</td>
        </tr>
      {/each}
      {#if sense.kun}
        <tr role="row"><th scope="row" role="rowheader">{t('sawndip.kun')}</th><td role="cell" class="none">—</td><td role="cell" class="none">—</td><td role="cell">{t('sawndip.anyPlace')}</td><td role="cell" class="chars">{@render known(sense.kun, row)}</td></tr>
      {/if}
      {#if sense.bouyei}
        <tr role="row">
          <th scope="row" role="rowheader">{t('sawndip.bouyei')}</th>
          <td role="cell"><span class="area">{@render branch(true, t('sawndip.bouyeiArea'), t('sawndip.bouyeiHelp'))}<span class="item">{t('sawndip.wangmo')}&nbsp;{#each sense.bouyei.said as said (said)}{@render reading(said)}{' '}{/each}</span><span class="item" lang="pcc">{sense.bouyei.word}</span></span></td>
          <td role="cell" class="none">—</td>
          <td role="cell"><a title={t('sawndip.bySpellingHelp')} href="https://zi.tools/?secondary=character_set&set=G%E5%B8%83%E4%BE%9D">{t('sawndip.bySpelling')}</a></td>
          <td role="cell" class="chars">{#each sense.bouyei.forms as form (form)}{@render character({ form, sources: [] }, row)}{/each}</td>
        </tr>
      {/if}
      {#if sense.giay}{@render abroad(t('sawndip.giay'), t('sawndip.north'), GREGERSON, [[t('sawndip.laoCai'), sense.giay]], undefined)}{/if}
      {#if sense.tay}
        <tr role="row">
          <th scope="row" role="rowheader">{t('sawndip.tay')}</th>
          <td role="cell"><span class="area">{@render branch(false, t('sawndip.tayArea'), undefined)}{#if sense.caoBang}<span class="item">{t('sawndip.caoBang')}&nbsp;{#each sense.caoBang as said (said)}{@render reading(said)}{' '}{/each}</span>{/if}{#each sense.tay as item (item.word)}<span class="item" lang="tyz">{item.word}</span>{' '}{/each}</span></td>
          <td role="cell" class="none">—</td>
          <td role="cell">{t('sawndip.inDictionary')}{colon}{#each sense.tay.flatMap(item => item.entries) as [form, url], at (url)}{at ? comma : ''}<a href={url} lang="und-Hani">{form}</a>{/each}</td>
          <td role="cell" class="chars">{#each [...new Set(sense.tay.flatMap(item => item.entries.map(([form]) => form)))] as form (form)}{@render character({ form, sources: [] }, row)}{/each}</td>
        </tr>
      {/if}
      {#if sense.jinlong || sense.haLang}{@render abroad(t('sawndip.dai'), `${t('sawndip.south')}·${t('sawndip.tayArea')}`, t('sawndip.liShenglan'), [
        ...(sense.jinlong ? [/** @type {[string, [string, number]]} */ ([t('sawndip.jinlong'), sense.jinlong])] : []),
        ...(sense.haLang ? [/** @type {[string, [string, number]]} */ ([t('sawndip.haLang'), sense.haLang])] : [])], sense.jinlong && t('sawndip.daiHelp'))}{/if}
      {#if sense.langSon}{@render abroad(t('sawndip.nung'), t('sawndip.south'), t('sawndip.langSonSource'), [[t('sawndip.langSon'), sense.langSon]], undefined)}{/if}
      {#if sense.caoLan}{@render abroad(t('sawndip.caoLan'), t('sawndip.between'), GREGERSON, [[t('sawndip.tuyenQuang'), sense.caoLan]], undefined)}{/if}
      {#if closes(row)}<tr role="row"><th scope="row" role="rowheader">{t('sawndip.others')}</th>{@render others(row)}</tr>{/if}
    </tbody>
  {/each}
  {#if (unplaced(row).length || row.wuming) && !closes(row)}
    <tbody role="rowgroup"><tr role="row">
      <th class="word" scope="row" role="rowheader"><div class="plain">{@render meaning(row)} <span lang="za">{row.word}</span></div></th>
      <td role="cell" class="none">—</td>{@render others(row)}
    </tr></tbody>
  {/if}
  {/each}
</table>
</div>
{#if mapped}<SawndipMap sense={mapped.sense} {headOf} characters={mappedCharacters} onclose={() => { mapped = null }} />{/if}

<style>
  .space{container-type:inline-size}
  table{border-collapse:collapse;inline-size:100%;line-height:1.5;word-break:keep-all;overflow-wrap:break-word}
  table:lang(ja){word-break:normal;overflow-wrap:anywhere}
  thead th:nth-child(1){inline-size:17%}
  thead th:nth-child(2){inline-size:8%}
  thead th:nth-child(3){inline-size:25%}
  thead th:nth-child(4){inline-size:23%}
  thead th:nth-child(5){inline-size:14%}
  th,td{text-align:start;vertical-align:middle;padding:var(--ui-space-xs) var(--ui-space-sm);border:0;border-block-end:1px solid var(--ui-color-border)}
  tbody th{font-weight:inherit}
  tr:has(>.word[scope=row])>*{vertical-align:top}
  thead th{background:var(--ui-color-surface-sunken);color:var(--ui-color-ink);font-weight:700}
  .word button{font:inherit;color:inherit;text-align:start;background:none;border:0;padding:var(--ui-space-xs) 0;cursor:pointer;text-decoration:underline;text-decoration-color:var(--ui-color-accent);text-underline-offset:.3em}
  .word button:hover{color:var(--ui-color-accent-ink)}
  .plain{display:flex;flex-wrap:wrap;gap:0 .4em}
  .plain :global(ol){order:1;flex-basis:100%}
  .more{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .reading{white-space:nowrap}
  .word,.branch,thead th{word-break:normal;overflow-wrap:anywhere}
  tbody th:not(.word){min-inline-size:4.5em}
  sup{font-size:.7em;line-height:0}
  .item{margin-inline-end:.75em;word-break:keep-all;overflow-wrap:break-word}
  .said{display:inline-block;margin-inline-end:.5em}
  .area,.verdict{display:block}
  .branch{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft);margin-inline-end:.25em}
  .fit{color:light-dark(#1d7a46,#6fcf97)}
  .off{color:light-dark(#b0452c,#f0957c)}
  .chars{min-inline-size:7.5rem}
  @container(max-width:720px){.chars{min-inline-size:5.5rem}}
  .chars :global(.glyph){display:inline-grid;padding:0;margin-inline-end:.3em;font-size:1.6rem;min-inline-size:0;min-block-size:0;vertical-align:middle}
  .chars :global(.drawn){display:grid;inline-size:1.6rem;block-size:1.6rem;font-size:inherit;margin:0;padding:0}
  .chars :global(.drawn svg){inline-size:1.6rem;block-size:1.6rem}
  @container(max-width:600px){
    table,tbody{display:block}
    thead,thead tr{display:block}
    thead th{display:block;padding-block:var(--ui-space-xs)}
    thead th:not(:nth-child(5)){position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    thead th:nth-child(5){inline-size:auto}
    tbody tr{display:grid;grid-template-columns:4.5rem minmax(0,1fr);border-block-end:1px solid var(--ui-color-border);padding-block:var(--ui-space-xs)}
    tbody :is(th,td){border:0;padding:0;grid-column:2;inline-size:auto}
    tbody th:not(.word){grid-column:1}
    .word{grid-column:1/-1}
    .none{display:none}
  }
</style>
