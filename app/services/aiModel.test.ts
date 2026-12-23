import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_MODEL } from '../lib/aiModels'
import { getSelectedModel, predict, saveSelectedModel } from './aiModel'

const fakeKV = (initial: Record<string, string> = {}) => {
  const store = new Map(Object.entries(initial))
  return {
    get: async (key: string) => store.get(key) ?? null,
    put: async (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

const picked = { name: '@cf/a/picked', reasoning: false }

describe('selected model', () => {
  it('starts with the default model', async () => {
    expect(await getSelectedModel(fakeKV())).toEqual(DEFAULT_MODEL)
  })

  it('returns the saved model', async () => {
    const kv = fakeKV()
    await saveSelectedModel(kv, picked)
    expect(await getSelectedModel(kv)).toEqual(picked)
  })

  it.each(['not json', '{"name":1}'])(
    'ignores the broken value %s',
    async (value) => {
      expect(await getSelectedModel(fakeKV({ 'ai-model': value }))).toEqual(
        DEFAULT_MODEL,
      )
    },
  )
})

describe('predict', () => {
  it('uses the selected model', async () => {
    const run = vi.fn(async () => ({ response: '続き' }))
    expect(await predict({ run }, picked, '本文')).toEqual({
      text: '続き',
      model: picked.name,
    })
    expect(run).toHaveBeenCalledTimes(1)
  })

  it.each([
    '5028: @cf/a/picked was deprecated on 2026-11-20.',
    '5007: No such model @cf/a/picked or task',
    '5018: This account is not allowed to access @cf/a/picked.',
  ])('falls back to the default model on "%s"', async (message) => {
    const run = vi.fn(async (name: string) => {
      if (name === picked.name) throw new Error(message)
      return { choices: [{ message: { content: '続き' } }] }
    })
    expect(await predict({ run }, picked, '本文')).toEqual({
      text: '続き',
      model: DEFAULT_MODEL.name,
    })
  })

  it('does not retry when the daily allocation is used up', async () => {
    const run = vi.fn(async () => {
      throw new Error('4006: you have used up your daily free allocation')
    })
    await expect(predict({ run }, picked, '本文')).rejects.toThrow('4006')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('does not retry the default model with itself', async () => {
    const run = vi.fn(async () => {
      throw new Error('5028: deprecated')
    })
    await expect(predict({ run }, DEFAULT_MODEL, '本文')).rejects.toThrow()
    expect(run).toHaveBeenCalledTimes(1)
  })
})
