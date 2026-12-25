import type { ErrorHandler } from 'hono'
import { Meta } from '../components/meta'

const heading = '500 Internal Server Error'

const handler: ErrorHandler = (e, c) => {
  if ('getResponse' in e) {
    return e.getResponse()
  }
  console.error(e.message)
  c.status(500)
  return c.render(<Meta title={heading} />, { heading })
}

export default handler
