import { describe, expect, it } from 'vitest'
import { buildInput, readText, toSelectableModels } from './aiModels'
import { buildMessages } from './suggestion'

type Properties = Record<string, unknown>

const price = (input: number, output?: number) => [
  { unit: 'per M input tokens', price: input, currency: 'USD' },
  ...(output === undefined
    ? []
    : [{ unit: 'per M output tokens', price: output, currency: 'USD' }]),
]

const entry = (
  name: string,
  properties: Properties = {},
  createdAt = '2026-04-02 15:05:22.642',
) => ({
  name,
  created_at: createdAt,
  properties: Object.entries({ price: price(0.1, 0.3), ...properties }).map(
    ([property_id, value]) => ({ property_id, value }),
  ),
})

const names = (entries: unknown[]) =>
  toSelectableModels(entries).map((model) => model.name)

describe('toSelectableModels', () => {
  it('describes a model and estimates its free daily uses', () => {
    expect(
      toSelectableModels([
        entry('@cf/google/gemma-4-26b-a4b-it', {
          reasoning: 'true',
          reasoning_effort: { mandatory: false },
          planned_deprecation_date: '2026-12-28',
        }),
      ]),
    ).toEqual([
      {
        name: '@cf/google/gemma-4-26b-a4b-it',
        released: '2026-04-02',
        retires: '2026-12-28',
        reasoning: true,
        dailyUses: 948,
      },
    ])
  })

  it('sorts the newest model first', () => {
    expect(
      names([
        entry('@cf/a/old', {}, '2024-04-01 00:00:00.000'),
        entry('@cf/a/new', {}, '2026-08-17 00:00:00.000'),
        entry('@cf/a/mid', {}, '2025-04-05 00:00:00.000'),
      ]),
    ).toEqual(['@cf/a/new', '@cf/a/mid', '@cf/a/old'])
  })

  it('leaves out models that need a paid plan', () => {
    expect(
      names([
        entry('@cf/a/paid', { require_workers_paid: 'true' }),
        entry('@cf/a/free', { require_workers_paid: 'false' }),
      ]),
    ).toEqual(['@cf/a/free'])
  })

  it('leaves out models that cannot continue the text', () => {
    expect(
      names([
        entry('@cf/a/decides', { price: price(0.24) }),
        entry('@cf/a/no-price', { price: undefined }),
        entry('@cf/a/always-reasons', {
          reasoning: 'true',
          reasoning_effort: { mandatory: true },
        }),
        entry('@cf/meta/llama-guard-3-8b'),
        entry('@cf/meta/llama-3.2-11b-vision-instruct'),
      ]),
    ).toEqual([])
  })

  it('skips malformed entries and keeps the rest', () => {
    expect(
      names([null, {}, { name: '@cf/a/broken' }, entry('@cf/a/ok')]),
    ).toEqual(['@cf/a/ok'])
  })

  it('keeps a model that costs nothing', () => {
    const [model] = toSelectableModels([
      entry('@cf/a/zero', { price: price(0, 0) }),
    ])
    expect(model?.dailyUses).toBeNull()
  })
})

describe('buildInput', () => {
  const context = { before: '前の文．', after: '後の文．' }

  it('leaves enough room for a sentence, and stops at the closing tag', () => {
    const input = buildInput({ name: '@cf/a/b', reasoning: false }, context)
    expect(input).toEqual({
      messages: buildMessages(context),
      max_tokens: 60,
      temperature: 0.3,
      stop: ['</before>', '<after>', '</after>'],
    })
  })

  it('turns off the reasoning of reasoning models', () => {
    const input = buildInput({ name: '@cf/a/b', reasoning: true }, context)
    expect(input).toMatchObject({
      messages: buildMessages(context),
      chat_template_kwargs: { enable_thinking: false },
    })
  })
})

describe('readText', () => {
  it.each([
    ['response', { response: '続き' }, '続き'],
    ['chat', { choices: [{ message: { content: '続き' } }] }, '続き'],
    ['completion', { choices: [{ text: '続き' }] }, '続き'],
    ['number', { response: 2026 }, '2026'],
    ['reasoning only', { choices: [{ message: { content: null } }] }, ''],
    ['no choices', { choices: [] }, ''],
    ['unknown', undefined, ''],
  ])('reads a %s result', (_label, output, expected) => {
    expect(readText(output)).toBe(expected)
  })
})
