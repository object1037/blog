import { showRoutes } from 'hono/dev'
import { createApp } from 'honox/server'
import { noStoreByDefault } from './middlewares/cache'

const app = createApp({ init: (app) => app.use(noStoreByDefault) })

showRoutes(app)

export default app
