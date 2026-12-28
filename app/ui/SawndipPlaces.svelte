<script>
  // The readings of a Zhuang word by place, one line for each initial, with the phonetics and characters that go with them.
  import { PLACES } from '../../scripts/sources/sawndip-places.mjs'
  import { i18n, t } from '../lib/i18n.svelte.js'

  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedPhonetic} PlacedPhonetic */
  /** @type {{ senses: import('../../scripts/sources/sawndip-places.mjs').PlacedSense[], forms: import('../lib/sawndip.js').SawndipForm[], character: import('svelte').Snippet<[import('../lib/sawndip.js').SawndipForm]> }} */
  const { senses, forms, character } = $props()

  const han = $derived(i18n.locale === 'zh-Hans' ? 'hans' : i18n.locale === 'en' ? 'en' : 'zh')
  const chinese = $derived(i18n.locale.startsWith('zh'))
  const byForm = $derived(new Map(forms.map(item => [item.form, item])))
  /** @param {string[]} places */
  const namesOf = places => places.map(id => PLACES[id][han]).join(han === 'en' ? ', ' : '、')
  /** A reading cut into its sounds and tone numbers. @param {string} text */
  const pieces = text => text.split(/(\d+′?)/).filter(Boolean)
  /** @param {PlacedPhonetic} item */
  const verdict = item => (item.unsure ? t('sawndip.unsure')
    : [item.off ? t('sawndip.differs', { parts: item.off.map(part => t(`sawndip.part.${part}`)).join(han === 'en' ? ', ' : '、') }) : t('sawndip.fits'), item.open ? t('sawndip.open') : ''].filter(Boolean).join(han === 'en' ? '; ' : '；'))
</script>

{#snippet reading(/** @type {string} */ text)}<span class="reading" lang="und-fonipa">{#each pieces(text) as piece}{#if /^\d/.test(piece)}<sup>{piece}</sup>{:else}{piece}{/if}{/each}</span>{/snippet}

{#each senses as sense (sense.en)}
  <table role="table">
    <caption>{chinese ? sense[han === 'hans' ? 'hans' : 'zh'] : sense.en}<span class="ui-hint tag" title={t('sawndip.inferredHelp')}>{t('sawndip.inferred')}</span></caption>
    <thead role="rowgroup"><tr role="row">
      <th scope="col" role="columnheader">{t('sawndip.initial')}</th>
      <th scope="col" role="columnheader">{t('sawndip.readings')}</th>
      <th scope="col" role="columnheader">{t('sawndip.phonetic')}</th>
      <th scope="col" role="columnheader">{t('etymons.characters')}</th>
    </tr></thead>
    <tbody role="rowgroup">
      {#each sense.lines as line (line.at.join())}
        {@const rows = line.by.length ? line.by : [null]}
        {#each rows as item, at (item?.char ?? '')}
          <tr role="row" class:first={!at}>
            {#if !at}
              <th scope="rowgroup" role="rowheader" rowspan={rows.length} lang="und-fonipa">{line.at.map(key => (key.startsWith('-') ? key : `${key}-`)).join(' ')}</th>
              <td role="cell" rowspan={rows.length}><ul>{#each line.readings as [form, places] (form)}<li>{@render reading(form)} <span class="where">{namesOf(places)}</span></li>{/each}</ul></td>
            {/if}
            <td role="cell">{#if item}
              <span class="phonetic" lang="und-Hani">{item.char}</span>
              {#each item.said as [kind, variety, said] (kind)}<span class="said" title={variety}><span class="where">{t(`sawndip.${kind}`)}</span> {@render reading(said)}</span>{/each}
              <span class="verdict" data-fit={item.unsure || item.off ? 'part' : 'full'}>{verdict(item)}</span>
            {/if}</td>
            <td role="cell" class="chars">{#if item}<div>{#each item.forms as form (form)}{@const known = byForm.get(form)}{#if known}{@render character(known)}{/if}{/each}</div>{/if}</td>
          </tr>
        {/each}
      {/each}
      {#if sense.kun}
        <tr role="row" class="first kin">
          <th scope="row" role="rowheader">{t('sawndip.kun')}</th>
          <td role="cell"></td>
          <td role="cell"><span class="verdict">{t('sawndip.anyPlace')}</span></td>
          <td role="cell" class="chars"><div>{#each sense.kun as form (form)}{@const known = byForm.get(form)}{#if known}{@render character(known)}{/if}{/each}</div></td>
        </tr>
      {/if}
      {#if sense.bouyei}
        <tr role="row" class="first kin">
          <th scope="row" role="rowheader">{t('sawndip.bouyei')}</th>
          <td role="cell"><span lang="pcc">{sense.bouyei.word}</span> {#each sense.bouyei.said as said (said)}{@render reading(said)}{' '}{/each}<span class="where">{t('sawndip.wangmo')}</span></td>
          <td role="cell"><span class="verdict" title={t('sawndip.bySpellingHelp')}><a href="https://zi.tools/?secondary=character_set&set=G%E5%B8%83%E4%BE%9D">{t('sawndip.bySpelling')}</a></span></td>
          <td role="cell" class="chars"><div>{#each sense.bouyei.forms as form (form)}{@render character({ form, sources: [] })}{/each}</div></td>
        </tr>
      {/if}
      {#each sense.tay ?? [] as item, at (item.word)}
        <tr role="row" class="kin" class:first={!at}>
          <th scope="row" role="rowheader">{at ? '' : t('sawndip.tay')}</th>
          <td role="cell"><span lang="tyz">{item.word}</span></td>
          <td role="cell"><span class="verdict" data-fit="full">{t('sawndip.inDictionary')}{#each item.entries as [form, url] (url)}{' '}<a href={url} lang="und-Hani">{form}</a>{/each}</span></td>
          <td role="cell" class="chars"><div>{#each item.entries as [form] (form)}{@render character({ form, sources: [] })}{/each}</div></td>
        </tr>
      {/each}
    </tbody>
  </table>
{/each}

<style>
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed;background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm)}
  table + :global(table){margin-block-start:var(--ui-space-md)}
  caption{text-align:start;padding-block:var(--ui-space-xs)}
  .tag{margin-inline-start:var(--ui-space-sm);cursor:help;text-decoration:underline dotted}
  th,td{text-align:start;vertical-align:top;padding:var(--ui-space-xs) var(--ui-space-sm);overflow-wrap:anywhere;line-height:1.5}
  thead th{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  th:first-child{inline-size:13%}
  thead th:nth-child(2){inline-size:35%}
  thead th:nth-child(4){inline-size:22%}
  tbody th{font-weight:inherit}
  tbody tr.first{border-block-start:1px solid var(--ui-color-border)}
  ul{margin:0;padding:0;list-style:none}
  sup{font-size:.7em;line-height:0}
  .reading{white-space:nowrap}
  .where{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .phonetic{font:1.35rem/1.2 var(--ui-font-script);margin-inline-end:var(--ui-space-xs)}
  .said{display:inline-block;margin-inline-end:var(--ui-space-sm)}
  .verdict{display:block;font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .verdict[data-fit=full]{color:var(--ui-color-success,var(--ui-color-accent));font-weight:600}
  .chars>div{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  @media(max-width:640px){
    table,tbody{display:block}
    caption{display:block;padding-inline:var(--ui-space-sm)}
    tbody th:empty{display:none}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--ui-space-xs);padding:var(--ui-space-xs) var(--ui-space-sm)}
    tbody th,tr:is(.first,.kin)>td:nth-child(2){grid-column:1/-1}
    tbody :is(th,td){padding:0;inline-size:auto}
    td:not(:has(*)){display:none}
  }
</style>
