import type { PropsWithChildren } from 'hono/jsx'

/** Looks like the notes in posts, whose styles only apply in the wrapper */
export const Notice = ({
  type,
  children,
}: PropsWithChildren<{ type: 'info' | 'warn' | 'danger' }>) => (
  <div class="markdown_wrapper">
    <aside class={`note ${type}`}>
      <div>{children}</div>
    </aside>
  </div>
)
