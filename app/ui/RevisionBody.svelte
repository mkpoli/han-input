<script>
  import { savedDynasty } from '../../src/taboo.js'
  import Evidence from './Evidence.svelte'
  import Citation from './Citation.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { tabooMethod } from '../lib/taboo-method.js'
  import { attributedReading } from '../lib/hun.js'
  import { KANGXI_RADICALS } from '../../src/radicals.js'
  import { dialectView } from '../lib/dialects.svelte.js'

  /** @type {{ data:import('../../src/wiki.js').Content }} */
  let { data } = $props()
  const sets = $derived(data.kind === 'dialect' ? dialectView()?.sets : null)
</script>

<div class="revision">
  {#if data.kind === 'post'}
    <b>{data.field}</b>
    {#if data.original}<div class="ui-hint">{t('wiki.original')} · {data.original}</div>{/if}
    <p>{data.text}</p>
  {:else if data.kind === 'dialect'}
    <b>{data.key} · {data.sets.map(id => sets?.find(set => set.id === id)?.label ?? id).join('、')}</b>
    <p>{[...data.readings.map(pair => pair.join(' ')), data.def, data.note].filter(Boolean).join('\n')}</p>
  {:else if data.kind === 'merge'}
    <b><span class="ui-script" lang="und-Hani">{data.part}</span> → <span class="ui-script" lang="und-Hani">{data.head}</span> · {t(data.merge ? 'phonetics.merged' : 'phonetics.apart')}</b>
    {#if data.note}<p>{data.note}</p>{/if}
  {:else if data.kind === 'hierarchy'}
    <b><span class="ui-script" lang="und-Hani">{data.part}</span> → <span class="ui-script" lang="und-Hani">{data.parent}</span> · {t(data.link ? 'phonetics.linked' : 'phonetics.unlinked')}</b>
    {#if data.note}<p>{data.note}</p>{/if}
  {:else if data.kind === 'radical'}
    <b><span class="ui-script" lang="und-Hani">{data.glyph}</span> · {t(data.split ? 'radicals.fromParent' : 'radicals.keptUnder', { parent: KANGXI_RADICALS[data.parent - 1] })}</b>
    {#if data.note}<p>{data.note}</p>{/if}
  {:else if data.kind === 'taboo'}
    {@const forms = [data.tabooForm, ...(data.altForms ?? [])].filter(Boolean)}
    <b><span class="ui-script" lang="und-Hani">{data.char}</span>{#if forms.length} → <span class="ui-script" lang="und-Hani">{forms.join(' / ')}</span>{/if} · {t(`taboo.dynasty.${savedDynasty(data.dynasty)}`)}{#if data.category} · {t(data.category === 'avoidance' ? 'taboo.category.avoidanceShort' : 'taboo.category.naming')}{/if} · {data.ruler}</b>
    <p>{[t(`taboo.kind.${data.rule}`), tabooMethod({ ...data, kind: data.rule }), data.avoids ? t('taboo.avoids', { char: `「${data.avoids}」` }) : '', data.omissionZh].filter(Boolean).join(' · ')}</p>
    {#if data.omissionEn}<p>{data.omissionEn}</p>{/if}
  {:else if data.kind === 'music'}
    <b><span class="ui-script" lang="und-Hani">{[data.char, data.ids].filter(Boolean).join(' ')}</span> · {t(`music.system.${data.system}`)} · {t(`music.subsystem.${data.subsystem}`)}</b>
    <p>{[[data.pitch, data.reading].filter(Boolean).join(' · '), data.roleZh, data.roleEn].filter(Boolean).join('\n')}</p>
    {#if data.variants?.length || data.components?.length || data.refs?.length}<p class="ui-script" lang="und-Hani">{[data.variants, data.components, data.refs].filter(list => list?.length).map(list => list?.join(' ')).join(' · ')}</p>{/if}
  {:else}
    <b>{data.char} · {data.dialect} · {data.reading}</b>
    {@const reading = attributedReading(data)}
    {#if reading.proposed}<span class="ui-hint">{t('hun.proposed')}</span>{/if}
    {#if reading.proposal}<a href={reading.proposal.url} target="_blank" rel="noopener noreferrer">{reading.proposal.name}</a>{/if}
    {#each [[t('hun.original'),data.original],[t('hun.position'),data.position],[t('hun.loan'),data.loan],[t('hun.gloss'),data.gloss],[t('hun.example'),data.example]] as [label,value]}
      {#if value}<p>{label} · {value}</p>{/if}
    {/each}
  {/if}
  {#if data.kind === 'hun' && data.pdf}<Evidence id={data.pdf} />{/if}
  {#if data.source}<div class="ui-hint">{t('hun.sourceLabel')} · <Citation source={data.source} /></div>{/if}
</div>

<style>
  .revision{overflow-wrap:anywhere}
  p{margin:0;white-space:pre-wrap}
</style>
