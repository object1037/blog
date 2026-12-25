// These plugins have no types of their own, and those in @types are for
// markdown-it 14
declare module 'markdown-it-container' {
  import type { MarkdownIt, RendererRule } from 'markdown-it'

  export type ContainerOpts = {
    marker?: string
    validate?: (params: string) => boolean
    render?: RendererRule
  }
  const container: (md: MarkdownIt, name: string, opts: ContainerOpts) => void
  export default container
}

declare module 'markdown-it-footnote' {
  import type { MarkdownIt } from 'markdown-it'

  const footnote: (md: MarkdownIt) => void
  export default footnote
}
