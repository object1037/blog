import { jsxRenderer } from 'hono/jsx-renderer'
import { Link, Script } from 'honox/server'
import { css } from '../../styled-system/css'
import { container, divider } from '../../styled-system/patterns'
import { Footer } from '../components/footer'
import { Header } from '../components/header'
import { FEED_PATH, FEED_TYPE } from '../lib/feed'
import { SITE_NAME } from '../lib/siteName'

export default jsxRenderer(({ children, heading, isDashboard }) => {
  const mainStyle = container({
    maxWidth: '3xl',
    px: { base: '7', md: '8', lg: '10' },
    mb: '4',
  })
  const dividerStyle = divider({
    color: 'neutral.700',
    w: '10',
    mt: '2',
  })
  const headingStyle = css({
    fontSize: '5xl',
    fontWeight: 'bold',
    py: '6',
  })

  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" href="/favicon.ico" />
        <link
          rel="alternate"
          type={FEED_TYPE}
          title={SITE_NAME}
          href={FEED_PATH}
        />
        <Link href="/app/styles/index.css" rel="stylesheet" />
        <Script src="/app/client.ts" async />
        {import.meta.env.DEV && <script type="module" src="/@vite/client" />}
      </head>
      <body>
        <Header dashboard={!!isDashboard} />
        <main class={mainStyle}>
          <div class={dividerStyle}></div>
          <article>
            <h1 class={headingStyle}>{heading}</h1>
            {children}
          </article>
        </main>
        <Footer />
      </body>
    </html>
  )
})
