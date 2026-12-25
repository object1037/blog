import * as v from 'valibot'

export type Prediction = { text: string; unavailableModel: string | null }

const responseSchema = v.object({
  response: v.string(),
  unavailableModel: v.nullable(v.string()),
})

/** Asks for AI suggestions, of which only the latest one matters */
export const createPredictor = () => {
  let controller: AbortController | undefined

  const cancel = () => controller?.abort()

  /** Returns null when there is nothing to suggest, or not anymore */
  const predict = async (content: string): Promise<Prediction | null> => {
    cancel()
    controller = new AbortController()
    const { signal } = controller
    try {
      const res = await fetch('/api/get-prediction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
        signal,
      })
      const { response, unavailableModel } = v.parse(
        responseSchema,
        await res.json(),
      )
      if (signal.aborted) return null
      return { text: response.replaceAll('\n', ' ').trim(), unavailableModel }
    } catch (e) {
      if (!signal.aborted) console.error(e)
      return null
    }
  }

  return { predict, cancel }
}
