import { useState } from 'hono/jsx'
import { Check, Copy } from 'lucide'
import { css } from '../../styled-system/css'
import { TwitterIcon } from '../components/brandIcons'
import { IconLink } from '../components/iconLink'
import { LucideIcon } from '../components/lucideIcon'

const copyHandler = async (
  text: string,
  setCopied: (value: boolean) => void,
) => {
  await navigator.clipboard.writeText(text)
  setCopied(true)
  setTimeout(() => setCopied(false), 2000)
}

export const Share = ({ title, url }: { title: string; url: string }) => {
  const [copied, setCopied] = useState(false)

  const text = `${title}｜ゆるふわインターネット\n`

  const headingStyle = css({
    fontSize: 'xs',
    fontWeight: 'medium',
    mr: '4',
  })
  const containerStyle = css({
    display: 'flex',
    gap: '2',
    alignItems: 'center',
    py: '2',
    my: '6',
    color: 'neutral.700',
    borderTopWidth: '1px',
    borderColor: 'neutral.200',
  })
  const buttonStyle = css({
    fontSize: 'xl',
    p: '1.5',
    cursor: 'pointer',
    transition: 'colors',
    _hover: {
      color: 'neutral.400',
    },
  })
  return (
    <section class={containerStyle}>
      <h2 class={headingStyle}>SHARE</h2>
      <IconLink
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`}
        icon={TwitterIcon}
        title="Post to Twitter"
        class={buttonStyle}
      />
      <button
        type="button"
        onClick={() => copyHandler(`${text}${url}`, setCopied)}
        class={buttonStyle}
      >
        <LucideIcon icon={copied ? Check : Copy} title="Copy title and URL" />
      </button>
    </section>
  )
}
