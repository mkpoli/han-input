<script>
  /** @type {{ sections?: number, tiles?: number, compact?: boolean }} */
  let { sections = 2, tiles = 8, compact = false } = $props()

  const sectionList = $derived(Array.from({ length: Math.max(1, sections) }, (_, i) => i))
  const tileList = $derived(Array.from({ length: Math.max(1, tiles) }, (_, i) => i))
</script>

<div class="skeleton" class:compact aria-busy="true" inert aria-hidden="true">
  {#each sectionList as sectionIndex (sectionIndex)}
    <section class="ui-section">
      <h2 class="ui-label" style:--head-end={sectionIndex % 2 === 0 ? '26%' : '34%'}>Loading section</h2>
      <div class="ui-tiles" style:--ui-tile-size="56px">
        {#each tileList as tileIndex (tileIndex)}
          <button class="ui-tile" type="button" tabindex="-1">字</button>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .skeleton[aria-busy='true'] {
    --skeleton-tone: color-mix(in oklab, var(--ui-color-surface) 84%, var(--ui-color-ink));
    --skeleton-highlight: color-mix(in oklab, var(--ui-color-surface) 94%, var(--ui-color-ink));
  }

  .skeleton.compact {
    margin-block-start: var(--ui-space-xs);
  }

  .skeleton[aria-busy='true'] h2 {
    --bar-height: 1.25cap;
    --bar-radius: calc(var(--bar-height) / 4);
    --bar-gap: calc(1lh - var(--bar-height));
    --bar-end: var(--head-end, 28%);
    --bars: shape(
      from var(--bar-radius) calc(var(--bar-gap) / 2),
      hline to calc(var(--bar-end) - var(--bar-radius)),
      arc to var(--bar-end) calc(var(--bar-gap) / 2 + var(--bar-radius)) of var(--bar-radius) var(--bar-radius) cw,
      vline to calc(var(--bar-gap) / 2 + var(--bar-height) - var(--bar-radius)),
      arc to calc(var(--bar-end) - var(--bar-radius)) calc(var(--bar-gap) / 2 + var(--bar-height)) of var(--bar-radius) var(--bar-radius) cw,
      hline to var(--bar-radius),
      arc to 0 calc(var(--bar-gap) / 2 + var(--bar-height) - var(--bar-radius)) of var(--bar-radius) var(--bar-radius) cw,
      vline to calc(var(--bar-gap) / 2 + var(--bar-radius)),
      arc to var(--bar-radius) calc(var(--bar-gap) / 2) of var(--bar-radius) var(--bar-radius) cw,
      close
    );
    display: block;
    min-block-size: 1lh;
    max-block-size: 1lh;
    overflow: hidden;
    user-select: none;
    color: transparent;
    background-color: var(--skeleton-tone);
    clip-path: var(--bars);
  }

  @supports not (clip-path: shape(from 0 0, close)) {
    .skeleton[aria-busy='true'] h2 {
      inline-size: var(--head-end, 28%);
      border-radius: var(--bar-radius);
    }
  }

  .skeleton[aria-busy='true'] button {
    color: transparent;
    border-color: transparent;
    background-image: none;
    user-select: none;
    background-color: var(--skeleton-tone);
  }

  @media (prefers-reduced-motion: no-preference) {
    .skeleton[aria-busy='true'] :is(h2, button) {
      background-image: linear-gradient(
        110deg,
        transparent 25%,
        var(--skeleton-highlight) 50%,
        transparent 75%
      );
      background-size: 200% 100%;
      background-attachment: fixed;
      animation: skeleton-shimmer 1.4s linear infinite;
    }
  }

  @keyframes skeleton-shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
  }

  @media (forced-colors: active) {
    .skeleton[aria-busy='true'] {
      --skeleton-tone: GrayText;
      --skeleton-highlight: GrayText;
    }

    .skeleton[aria-busy='true'] :is(h2, button) {
      forced-color-adjust: none;
    }
  }
</style>
