import { useEffect, useMemo, useRef, useState } from 'hono/jsx'
import { Brain, CloudUpload } from 'lucide'
import * as v from 'valibot'
import { css } from '../../styled-system/css'
import { grid } from '../../styled-system/patterns'
import { LucideIcon } from '../components/lucideIcon'
import { ModelPicker } from '../components/modelPicker'
import { Preview } from '../components/preview'
import { highlight, initHighlighter } from '../lib/highlight.client'
import { markdownToBlocks } from '../lib/markdown'
import { createScrollSync } from '../lib/scrollSync.client'

const handleKeydown = (
  e: KeyboardEvent,
  isComposing: boolean,
  prediction: string,
  setPrediction: (pred: string) => void,
) => {
  if (e.code === 'Tab' && !isComposing) {
    const insertText = prediction || '  '
    document.execCommand('insertHTML', false, insertText)
    if (prediction) {
      setPrediction('')
    }
    e.preventDefault()
  }
}

const getInsertedContent = (
  content: string,
  cursorPos: number | undefined,
  prediction: string,
) => {
  const contentBeforeCursor = content.slice(0, cursorPos ?? content.length)
  const contentAfterCursor = content.slice(cursorPos ?? content.length)
  return `${contentBeforeCursor}${prediction}${contentAfterCursor}`
}

const highlightPrediction = (
  codeBlock: HTMLElement | null,
  cursorPos: number | undefined,
  prediction: string,
) => {
  if (!codeBlock?.firstChild || cursorPos === undefined) {
    return
  }
  const predRange = new Range()
  predRange.setStart(codeBlock.firstChild, cursorPos)
  predRange.setEnd(codeBlock.firstChild, cursorPos + prediction.length)
  CSS.highlights.get('prediction')?.add(predRange)
}

export const Editor = ({
  initialValue = '',
  id,
}: {
  initialValue?: string
  id: number | undefined
}) => {
  const codeBlockRef = useRef<HTMLElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const editorPaneRef = useRef<HTMLDivElement>(null)
  const previewPaneRef = useRef<HTMLDivElement>(null)
  const scrollSyncRef = useRef<ReturnType<typeof createScrollSync>>(null)
  const [content, setContent] = useState(initialValue)
  const [cursorPos, setCursorPos] = useState<number | undefined>(undefined)
  const [prediction, setPrediction] = useState<string>('')
  const [isComposing, setIsComposing] = useState(false)
  const [predictionEnabled, setPredictionEnabled] = useState(true)
  const [unavailableModel, setUnavailableModel] = useState<string | null>(null)
  const blocks = useMemo(() => markdownToBlocks(content), [content])

  useEffect(() => {
    initHighlighter()
    updateTextareaHeight()

    const editorPane = editorPaneRef.current
    const source = codeBlockRef.current
    const previewPane = previewPaneRef.current
    if (!editorPane || !source || !previewPane) return
    const scrollSync = createScrollSync(editorPane, source, previewPane)
    scrollSyncRef.current = scrollSync
    return scrollSync.destroy
  }, [])

  useEffect(() => {
    scrollSyncRef.current?.syncFrom('editor')
  }, [blocks])

  useEffect(() => {
    highlight(
      codeBlockRef.current,
      getInsertedContent(content, cursorPos, prediction),
      'markdown',
    )
    highlightPrediction(codeBlockRef.current, cursorPos, prediction)
  }, [content, cursorPos, prediction])

  useEffect(() => {
    if (!isComposing && textareaRef.current && predictionEnabled) {
      const contentBeforeCursor = content.slice(0, cursorPos)
      const timeoutId = setTimeout(() => predict(contentBeforeCursor), 500)
      return () => clearTimeout(timeoutId)
    }
    return
  }, [content, isComposing, cursorPos])

  const updateTextareaHeight = () => {
    const target = textareaRef.current
    if (!target) return
    target.style.height = 'auto'
    target.style.height = `${target.scrollHeight}px`
  }

  const predict = async (content: string) => {
    if (content !== initialValue) {
      try {
        const predictResult = await fetch('/api/get-prediction', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content }),
        })

        const { response, unavailableModel } = v.parse(
          v.object({
            response: v.string(),
            unavailableModel: v.nullable(v.string()),
          }),
          await predictResult.json(),
        )
        setUnavailableModel(unavailableModel)

        const replaced = response.replaceAll('\n', ' ').trim()
        setPrediction(replaced)
      } catch (e) {
        console.error(e)
        setPrediction('')
      }
    } else {
      setPrediction('')
    }
  }

  const layoutStyle = grid({
    position: 'relative',
    columns: 2,
    mb: '6',
  })
  const container = css({
    position: 'relative',
    w: 'full',
    h: '3xl',
    overflow: 'auto',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    rounded: 'lg',
    transition: 'colors',
    '&:has(textarea:focus-visible)': {
      borderColor: 'neutral.400',
    },
  })
  const editorCommonStyle = css.raw({
    position: 'absolute',
    inset: '0',
    w: 'full',
    h: 'full',
    p: '4',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    rounded: 'lg',
    fontSize: 'sm',
    fontFamily: 'mono',
  })
  const preStyle = css(editorCommonStyle, {
    pointerEvents: 'none',
  })
  const editorStyle = css(editorCommonStyle, {
    bg: 'transparent',
    color: 'transparent',
    caretColor: { base: 'black', _osDark: 'white' },
    resize: 'none',
    overflow: 'hidden',
    _focusVisible: {
      outline: 'none',
    },
  })
  const buttonContainer = css({
    position: 'absolute',
    left: '[50%]',
    top: '3',
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: '6',
  })
  const buttonBaseStyle = css.raw({
    fontSize: 'xl',
    p: '2.5',
    rounded: 'full',
    borderWidth: '1px',
    borderColor: 'neutral.400',
    cursor: 'pointer',
    bg: 'neutral.50',
    transition: 'colors',
    _hover: {
      bg: 'neutral.400',
      color: 'neutral.50',
    },
  })
  const buttonStyle = css(buttonBaseStyle)
  const submitBStyle = css(buttonBaseStyle, {
    _hover: {
      bg: 'neutral.900',
      borderColor: 'neutral.900',
    },
  })
  const disabledBStyle = css(buttonBaseStyle, {
    color: 'neutral.300',
    borderColor: 'neutral.200',
  })

  const submitHandler = (e: SubmitEvent) => {
    if (!window.confirm('Are you sure you want to submit?')) {
      e.preventDefault()
    }
  }

  return (
    <>
      <ModelPicker
        unavailableModel={unavailableModel}
        onChange={() => setUnavailableModel(null)}
      />
      <div class={layoutStyle}>
        <form
          method="post"
          action="/new"
          onSubmit={(e) => submitHandler(e as SubmitEvent)}
        >
          <div class={container} ref={editorPaneRef}>
            <pre ref={codeBlockRef} class={preStyle}>
              {getInsertedContent(content, cursorPos, prediction)}
            </pre>
            <textarea
              name="content"
              value={content}
              ref={textareaRef}
              onChange={(e) => {
                setContent((e.target as HTMLTextAreaElement).value)
                setCursorPos((e.target as HTMLTextAreaElement).selectionStart)
                updateTextareaHeight()
              }}
              onKeyDown={(e) =>
                handleKeydown(e, isComposing, prediction, setPrediction)
              }
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              onSelectionChange={() => setPrediction('')}
              class={editorStyle}
            />
          </div>
          <div class={buttonContainer}>
            <button type="submit" class={submitBStyle}>
              <LucideIcon icon={CloudUpload} title="Submit" />
            </button>
            <button
              type="button"
              class={predictionEnabled ? buttonStyle : disabledBStyle}
              onClick={() => setPredictionEnabled(!predictionEnabled)}
            >
              <LucideIcon icon={Brain} title="Toggle AI suggestion" />
            </button>
          </div>
          <input type="hidden" name="id" value={id} />
        </form>
        <Preview blocks={blocks} paneRef={previewPaneRef} />
      </div>
    </>
  )
}
