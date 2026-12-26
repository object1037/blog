import Prism from 'prismjs'
import 'prismjs/components/prism-markdown'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-jsx'
import 'prismjs/components/prism-tsx'
import 'prismjs/components/prism-c'

export type ColoredRange = { type: string; start: number; end: number }

/** What `highlight.css` has colors for. Later ones are painted over the others */
export const tokenTypes = [
  'atrule',
  'attr-name',
  'attr-value',
  'bold',
  'boolean',
  'builtin',
  'cdata',
  'char',
  'class-name',
  'comment',
  'constant',
  'doctype',
  'entity',
  'function',
  'important',
  'inserted',
  'keyword',
  'number',
  'operator',
  'parameter',
  'prolog',
  'property',
  'punctuation',
  'selector',
  'string',
  'symbol',
  'tag',
  'url',
  'variable',
  'prediction',
]

const getGrammar = (language: string) => {
  // Prism keeps some functions next to the languages
  const grammar = Object.hasOwn(Prism.languages, language)
    ? Prism.languages[language]
    : undefined
  return typeof grammar === 'object' ? grammar : undefined
}

/** `Prism.tokenize` without the hooks leaves out parts of JSX and Markdown */
const tokenize = (code: string, grammar: Prism.Grammar, language: string) => {
  const env = { code, grammar, language, tokens: [] as Prism.TokenStream }
  Prism.hooks.run('before-tokenize', env)
  env.tokens = Prism.tokenize(env.code, env.grammar)
  Prism.hooks.run('after-tokenize', env)
  return env.tokens
}

/** The tokens of a code block in Markdown, which Prism leaves as text */
const tokenizeCodeBlock = ({ type, content }: Prism.Token, names: string[]) => {
  if (type !== 'code-block' || typeof content !== 'string') return
  const language = names
    .find((name) => name.startsWith('language-'))
    ?.replace('language-', '')
  const grammar = language && getGrammar(language)
  return grammar ? tokenize(content, grammar, language) : undefined
}

/** Returns undefined for languages that are not supported */
export const getColoredRanges = (
  content: string,
  language: string,
): ColoredRange[] | undefined => {
  const grammar = getGrammar(language)
  if (!grammar) return

  const ranges: ColoredRange[] = []
  let pos = 0
  // The innermost color wins, so that ranges never overlap
  const walk = (stream: Prism.TokenStream, inherited?: string) => {
    if (typeof stream === 'string') {
      const start = pos
      pos += stream.length
      if (inherited && start < pos) {
        ranges.push({ type: inherited, start, end: pos })
      }
    } else if (Array.isArray(stream)) {
      for (const token of stream) walk(token, inherited)
    } else {
      const names = [stream.alias ?? [], stream.type].flat()
      const type = names.find((name) => tokenTypes.includes(name))
      walk(
        tokenizeCodeBlock(stream, names) ?? stream.content,
        type ?? inherited,
      )
    }
  }
  walk(tokenize(content, grammar, language))
  return ranges
}
