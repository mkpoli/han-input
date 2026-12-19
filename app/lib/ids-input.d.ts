declare module '*?url' {
  const url: string
  export default url
}

declare module 'ids-input/messages/*.json' {
  const messages: Record<string, string>
  export default messages
}

declare module 'ids-input/svelte' {
  import type { Component } from 'svelte'
  export interface IdsEditor {
    readonly draft: string
    readonly canUndo: boolean
    readonly canRedo: boolean
    t(key: string, values?: Record<string, unknown>): string
    reset(text: string): void
    undo(): void
    redo(): void
    keydown(event: KeyboardEvent, options?: { root?: HTMLElement | null; slot?: HTMLInputElement | null }): void
    listen(listener: (text: string, whole: boolean) => void): () => void
  }
  export function createEditor(options: () => { adapter: unknown; messages?: Record<string, string>; locale?: string; disabled?: boolean; tintMode?: 'hover' | 'on' | 'off' }): IdsEditor
  export const IdsOperators: Component<{ editor: IdsEditor; keyHints?: boolean }>
  export const IdsTree: Component<{ editor: IdsEditor; keyHints?: boolean }>
  export const IdsPartTools: Component<{ editor: IdsEditor; slot?: HTMLInputElement | null }, {}, 'slot'>
  export const IdsPicker: Component<{ editor: IdsEditor; pickers?: ('find' | 'parts' | 'from' | 'templates')[]; recentKey?: string | null; title?: boolean }>
}

declare module '*/ids-input/src/svelte/fallback-font.js' {
  export function watchFallback(root: HTMLElement): () => void
}

declare module 'ids-input/adapter' {
  type Options = { signal?: AbortSignal }
  export interface IdsAdapter {
    encoded?(sequence: string, options?: Options & { exact?: boolean }): Promise<string[]>
    findByIds?(query: string, options?: Options & { limit?: number }): Promise<{ hits: { char: string, sequence: string }[], total: number, problem?: 'empty' | 'extra' | 'terms' }>
  }
  export function babelStoneAdapter(options: Record<string, string>): IdsAdapter
}
