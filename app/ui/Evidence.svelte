<script>
  import { t } from '../lib/i18n.svelte.js'
  /** @type {{ id: number }} */
  let { id } = $props()
</script>

<a href={'/api/wiki?topic=page%3A%2Fhun&pdf=' + id} download>{t('hun.pdfDownload')}</a>
