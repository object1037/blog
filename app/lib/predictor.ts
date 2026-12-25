import * as v from 'valibot'
import type { CursorContext } from './suggestion'

export type Prediction =
  { text: string; unavailableModel: string | null } | { error: string }

const responseSchema = v.object({
  response: v.string(),
  unavailableModel: v.nullable(v.string()),
})

const describeFailure = (res: Response | undefined) => {
  // requireAuth redirects to the login page
  if (res?.redirected) return 'Session expired. Log in from another tab'
  if (res?.status === 429) return "Today's free AI quota is used up"
  return 'Failed to get an AI suggestion'
}

/** Asks for AI suggestions, of which only the latest one matters */
export const createPredictor = () => {
  let controller: AbortController | undefined

  const cancel = () => controller?.abort()

  /** Returns null when the suggestion is not needed anymore */
  const predict = async (
    context: CursorContext,
  ): Promise<Prediction | null> => {
    cancel()
    controller = new AbortController()
    const { signal } = controller
    let res: Response | undefined
    try {
      res = await fetch('/api/get-prediction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(context),
        signal,
      })
      const { response, unavailableModel } = v.parse(
        responseSchema,
        await res.json(),
      )
      if (signal.aborted) return null
      return { text: response, unavailableModel }
    } catch (e) {
      if (signal.aborted) return null
      console.error(e)
      return { error: describeFailure(res) }
    }
  }

  return { predict, cancel }
}
