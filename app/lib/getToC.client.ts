export type ToCEl = {
  level: number
  text: string
  id: string
  children: ToCEl[]
}

const getHeadingText = (heading: Element) => {
  const clone = heading.cloneNode(true) as Element
  for (const ref of clone.querySelectorAll('.footnote-ref')) ref.remove()
  return clone.textContent ?? ''
}

export const getToC = () => {
  const headings = Array.from(document.querySelectorAll('h2,h3'))
  headings.pop() // Remove the heading for "Share"
  const headingsToC: ToCEl[] = headings.map((heading) => ({
    level: Number.parseInt(heading.tagName.slice(1), 10),
    text: getHeadingText(heading),
    id: heading.id,
    children: [],
  }))

  const toc = headingsToC.reduce((acc: ToCEl[], heading: ToCEl) => {
    let parent = acc

    while (parent.length > 0) {
      const last = parent.slice(-1)[0]
      if (!last || last.level >= heading.level) {
        break
      }
      parent = last.children
    }

    parent.push(heading)
    return acc
  }, [])

  return toc
}
