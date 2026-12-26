import * as v from 'valibot'
import { buildMessages, type CursorContext } from './suggestion'

export type ModelRef = { name: string; reasoning: boolean }

export type SelectableModel = ModelRef & {
  released: string
  retires: string | null
  // How many suggestions the free daily allocation covers, null if unlimited
  dailyUses: number | null
}

export const DEFAULT_MODEL: ModelRef = {
  name: '@cf/google/gemma-4-26b-a4b-it',
  reasoning: true,
}

const MAX_TOKENS = 60

// Listed as ordinary text generation models, but one classifies content and
// the other refuses to run until its license is accepted.
const UNSUITABLE_MODELS = [
  '@cf/meta/llama-guard-3-8b',
  '@cf/meta/llama-3.2-11b-vision-instruct',
]

// https://developers.cloudflare.com/workers-ai/platform/pricing/
const FREE_DAILY_USD = (10_000 / 1_000) * 0.011
const TYPICAL_INPUT_TOKENS = 1_100
const TYPICAL_OUTPUT_TOKENS = 20

const entrySchema = v.object({
  name: v.string(),
  created_at: v.string(),
  properties: v.array(
    v.object({ property_id: v.string(), value: v.unknown() }),
  ),
})

const priceSchema = v.array(v.object({ unit: v.string(), price: v.number() }))

const mandatoryReasoningSchema = v.object({ mandatory: v.literal(true) })

const toSelectableModel = (entry: unknown): SelectableModel | undefined => {
  const parsed = v.safeParse(entrySchema, entry)
  if (!parsed.success) return undefined

  const { name, created_at, properties } = parsed.output
  const property = new Map(properties.map((p) => [p.property_id, p.value]))

  if (
    UNSUITABLE_MODELS.includes(name) ||
    property.get('require_workers_paid') === 'true' ||
    v.is(mandatoryReasoningSchema, property.get('reasoning_effort'))
  ) {
    return undefined
  }

  // Models without an output price return decisions instead of text
  const prices = v.safeParse(priceSchema, property.get('price'))
  if (!prices.success) return undefined
  const priceOf = (unit: string) =>
    prices.output.find((p) => p.unit === unit)?.price
  const inputPrice = priceOf('per M input tokens')
  const outputPrice = priceOf('per M output tokens')
  if (inputPrice === undefined || outputPrice === undefined) return undefined

  const usdPerUse =
    (inputPrice * TYPICAL_INPUT_TOKENS + outputPrice * TYPICAL_OUTPUT_TOKENS) /
    1_000_000
  const retires = property.get('planned_deprecation_date')

  return {
    name,
    reasoning: property.get('reasoning') === 'true',
    released: created_at.slice(0, 10),
    retires: typeof retires === 'string' ? retires.slice(0, 10) : null,
    dailyUses: usdPerUse > 0 ? Math.floor(FREE_DAILY_USD / usdPerUse) : null,
  }
}

export const toSelectableModels = (entries: unknown[]): SelectableModel[] =>
  entries
    .map(toSelectableModel)
    .filter((model) => model !== undefined)
    .sort((a, b) => b.released.localeCompare(a.released))

// Reasoning models spend all of the output tokens on thinking unless it is
// turned off
export const buildInput = (
  { reasoning }: ModelRef,
  context: CursorContext,
) => ({
  messages: buildMessages(context),
  max_tokens: MAX_TOKENS,
  temperature: 0.3,
  stop: ['</before>', '<after>', '</after>'],
  ...(reasoning && { chat_template_kwargs: { enable_thinking: false } }),
})

// Numeric text can come back as a number
const textSchema = v.pipe(
  v.union([v.string(), v.number()]),
  v.transform(String),
)

const outputSchema = v.union([
  v.pipe(
    v.object({ response: textSchema }),
    v.transform((output) => output.response),
  ),
  v.pipe(
    v.object({
      choices: v.looseTuple([
        v.union([
          v.pipe(
            v.object({ message: v.object({ content: textSchema }) }),
            v.transform((choice) => choice.message.content),
          ),
          v.pipe(
            v.object({ text: textSchema }),
            v.transform((choice) => choice.text),
          ),
        ]),
      ]),
    }),
    v.transform((output) => output.choices[0]),
  ),
])

export const readText = (output: unknown): string => {
  const parsed = v.safeParse(outputSchema, output)
  return parsed.success ? parsed.output : ''
}
