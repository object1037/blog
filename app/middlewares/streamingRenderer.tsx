import { jsxRenderer } from 'hono/jsx-renderer'

/** Sends the article right away, and its link cards as they are fetched */
export const streamingRenderer = jsxRenderer(
  ({ children, Layout, ...props }) => <Layout {...props}>{children}</Layout>,
  { stream: { 'Content-Type': 'text/html; charset=UTF-8' } },
)
