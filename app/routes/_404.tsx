import type { NotFoundHandler } from 'hono'
import { Meta } from '../components/meta'

const heading = '404 Not Found'

const handler: NotFoundHandler = (c) => {
  c.status(404)
  return c.render(<Meta title={heading} />, { heading })
}

export default handler
