import * as v from 'valibot'
import {
  buildInput,
  DEFAULT_MODEL,
  type ModelRef,
  readText,
  toSelectableModels,
} from '../lib/aiModels'
import { type CursorContext, cleanSuggestion } from '../lib/suggestion'

const KV_KEY = 'ai-model'

const modelRefSchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.object({ name: v.string(), reasoning: v.boolean() }),
)

type ModelReader = { get: (key: string) => Promise<string | null> }
type ModelWriter = { put: (key: string, value: string) => Promise<void> }
type ModelLister = Pick<Ai, 'models'>
type ModelRunner = {
  run: (name: string, input: Record<string, unknown>) => Promise<unknown>
}

export const listModels = async (ai: ModelLister) =>
  toSelectableModels(
    await ai.models({ task: 'Text Generation', per_page: 100 }),
  )

export const getSelectedModel = async (kv: ModelReader): Promise<ModelRef> => {
  const parsed = v.safeParse(modelRefSchema, await kv.get(KV_KEY))
  return parsed.success ? parsed.output : DEFAULT_MODEL
}

// `reasoning` is saved too, so that suggestions work without the model list
export const saveSelectedModel = async (
  kv: ModelWriter,
  { name, reasoning }: ModelRef,
): Promise<void> => {
  await kv.put(KV_KEY, JSON.stringify({ name, reasoning }))
}

// 5007: no such model, 5018: not allowed for this account, 5028: deprecated
const isUnavailable = (error: unknown) =>
  error instanceof Error && /\b(5007|5018|5028): /.test(error.message)

export const isQuotaExceeded = (error: unknown) =>
  error instanceof Error && /\b4006: /.test(error.message)

export const predict = async (
  ai: ModelRunner,
  model: ModelRef,
  context: CursorContext,
): Promise<{ text: string; model: string }> => {
  try {
    const output = await ai.run(model.name, buildInput(model, context))
    return {
      text: cleanSuggestion(readText(output), context),
      model: model.name,
    }
  } catch (error) {
    if (model.name === DEFAULT_MODEL.name || !isUnavailable(error)) throw error
    console.error(`${model.name} is unavailable:`, error)
    return predict(ai, DEFAULT_MODEL, context)
  }
}
