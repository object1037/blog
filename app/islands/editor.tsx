import { useEffect, useMemo, useRef, useState } from 'hono/jsx'
import { Brain, CloudUpload, Eye } from 'lucide'
import { css } from '../../styled-system/css'
import { grid } from '../../styled-system/patterns'
import { IconLink } from '../components/iconLink'
import { LucideIcon } from '../components/lucideIcon'
import { ModelPicker } from '../components/modelPicker'
import { Notice } from '../components/notice'
import { Preview } from '../components/preview'
import { clearDraft, type Draft, loadDraft, storeDraft } from '../lib/draft'
import { highlight, initHighlighter } from '../lib/highlight.client'
import { guardLeave } from '../lib/leaveGuard.client'
import { markdownToBlocks } from '../lib/markdown'
import { renderOgImage } from '../lib/ogImage.client'
import { createPredictor } from '../lib/predictor'
import { hasUnsavedChanges, savePost } from '../lib/savePost'
import { createScrollSync } from '../lib/scrollSync.client'
import type { CursorContext } from '../lib/suggestion'
import { uploadOgImages } from '../lib/uploadOgImages'

const handleKeydown = (
  e: KeyboardEvent,
  isComposing: boolean,
  prediction: string,
  setPrediction: (pred: string) => void,
) => {
  if (e.code === 'Tab' && !isComposing) {
    const insertText = prediction || '  '
    document.execCommand('insertText', false, insertText)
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
  post,
}: {
  initialValue?: string
  post: { id: number; date: number } | undefined
}) => {
  const codeBlockRef = useRef<HTMLElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const editorPaneRef = useRef<HTMLDivElement>(null)
  const previewPaneRef = useRef<HTMLDivElement>(null)
  const scrollSyncRef = useRef<ReturnType<typeof createScrollSync>>(null)
  const savedContentRef = useRef(initialValue)
  // Suggestions start with the first edit
  const loadedContentRef = useRef(initialValue)
  // What the draft in this browser contains, and what it is based on
  const draftContentRef = useRef(initialValue)
  const draftBaseRef = useRef(initialValue)
  const predictor = useMemo(createPredictor, [])
  const [content, setContent] = useState(initialValue)
  const [cursorPos, setCursorPos] = useState<number | undefined>(undefined)
  const [prediction, setPrediction] = useState<string>('')
  const [isComposing, setIsComposing] = useState(false)
  const [predictionEnabled, setPredictionEnabled] = useState(true)
  const [unavailableModel, setUnavailableModel] = useState<string | null>(null)
  const [predictionError, setPredictionError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [restored, setRestored] = useState<Draft | null>(null)
  const [autosaveFailed, setAutosaveFailed] = useState(false)
  const blocks = useMemo(() => markdownToBlocks(content), [content])

  useEffect(() => {
    const draft = loadDraft(post?.id, initialValue)
    if (!draft) return
    loadedContentRef.current = draft.content
    draftContentRef.current = draft.content
    draftBaseRef.current = draft.base
    setContent(draft.content)
    setRestored(draft)
  }, [])

  useEffect(() => {
    if (content === draftContentRef.current) return
    const timeoutId = setTimeout(() => {
      const isStored = storeDraft(
        post?.id,
        content,
        savedContentRef.current ?? '',
        draftBaseRef.current ?? '',
      )
      if (isStored) draftContentRef.current = content
      setAutosaveFailed(!isStored)
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [content])

  // Also after restoring or discarding a draft. Layout effects are too early, as
  // the first ones run before the island is in the document
  useEffect(() => updateTextareaHeight(), [content])

  useEffect(() => {
    initHighlighter()

    const editorPane = editorPaneRef.current
    const source = codeBlockRef.current
    const previewPane = previewPaneRef.current
    if (!editorPane || !source || !previewPane) return
    const scrollSync = createScrollSync(editorPane, source, previewPane)
    scrollSyncRef.current = scrollSync
    return scrollSync.destroy
  }, [])

  useEffect(
    () =>
      guardLeave(() => {
        const current = textareaRef.current?.value
        return (
          current !== undefined &&
          hasUnsavedChanges(current, savedContentRef.current ?? '')
        )
      }),
    [],
  )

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
      const cursor = cursorPos ?? content.length
      const context = {
        before: content.slice(0, cursor),
        after: content.slice(cursor),
      }
      const timeoutId = setTimeout(() => predict(context), 500)
      return () => {
        clearTimeout(timeoutId)
        predictor.cancel()
      }
    }
    return
  }, [content, isComposing, cursorPos, predictionEnabled])

  const updateTextareaHeight = () => {
    const target = textareaRef.current
    if (!target) return
    target.style.height = 'auto'
    target.style.height = `${target.scrollHeight}px`
  }

  const predict = async (context: CursorContext) => {
    // The cursor has moved since the last edit
    if (textareaRef.current?.selectionStart !== context.before.length) return
    if (context.before === loadedContentRef.current) {
      setPrediction('')
      return
    }
    const result = await predictor.predict(context)
    if (!result) return
    if ('error' in result) {
      setPredictionError(result.error)
      return
    }
    setPredictionError('')
    setUnavailableModel(result.unavailableModel)
    setPrediction(result.text)
  }

  const toolbarStyle = css({
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    mb: '3',
    fontSize: 'sm',
  })
  // Only the panes go beyond the width of the article
  const layoutStyle = grid({
    position: 'relative',
    left: '[50%]',
    transform: 'translateX(-50%)',
    w: '[calc(100svw - 1.75rem)]',
    maxW: '6xl',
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
    minH: 'full',
    bg: 'transparent',
    color: 'transparent',
    caretColor: { base: 'black', _osDark: 'white' },
    resize: 'none',
    overflow: 'hidden',
    _focusVisible: {
      outline: 'none',
    },
  })
  const buttonBaseStyle = css.raw({
    fontSize: 'xl',
    p: '2.5',
    rounded: 'lg',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    cursor: 'pointer',
    transition: 'colors',
    _hover: {
      borderColor: 'neutral.400',
    },
  })
  const buttonStyle = css(buttonBaseStyle)
  const submitBStyle = css(buttonBaseStyle, {
    _hover: {
      color: 'neutral.50',
      bg: 'neutral.900',
      borderColor: 'neutral.900',
    },
  })
  const disabledBStyle = css(buttonBaseStyle, {
    color: 'neutral.300',
  })

  const savedBStyle = css(buttonBaseStyle, {
    bg: 'emerald.100',
    borderColor: 'emerald.300',
    _hover: {
      borderColor: 'emerald.300',
    },
  })
  const errorStyle = css({ pl: '8', mb: '4', color: 'red.700' })

  const noticeStyle = css({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '4',
  })
  const discardBStyle = css({
    flexShrink: '0',
    cursor: 'pointer',
    textDecoration: 'underline',
  })

  const forgetDraft = (saved: string) => {
    clearDraft(post?.id)
    draftContentRef.current = saved
    draftBaseRef.current = saved
    setRestored(null)
  }

  const discardDraft = () => {
    if (!window.confirm('Discard all unsaved changes?')) return
    const saved = savedContentRef.current ?? ''
    loadedContentRef.current = saved
    setContent(saved)
    forgetDraft(saved)
  }

  const submitHandler = async (e: SubmitEvent) => {
    e.preventDefault()
    if (isSaving || !window.confirm('Are you sure you want to submit?')) {
      return
    }

    setIsSaving(true)
    setErrors([])
    const result = await savePost(content, post?.id)
    if (!result.success) {
      setIsSaving(false)
      setErrors(result.errors)
      return
    }

    savedContentRef.current = content
    forgetDraft(content)
    if (result.ogPost) {
      const failed = await uploadOgImages([result.ogPost], renderOgImage)
      if (failed.length > 0) {
        alert(
          'The post was saved, but its OGP image could not be updated. Submit again, or update all images from the dashboard.',
        )
      }
    }
    // The URL of this page contains the date. Stay read-only until it changes,
    // as further edits would be lost
    if (result.date !== post?.date) {
      window.location.replace(`/posts/${result.date}/edit`)
      return
    }
    setIsSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <>
      <div class={toolbarStyle}>
        <ModelPicker
          unavailableModel={unavailableModel}
          predictionError={predictionError}
          onChange={() => {
            setUnavailableModel(null)
            setPredictionError('')
          }}
        />
        <button
          type="button"
          aria-pressed={predictionEnabled ? 'true' : 'false'}
          class={predictionEnabled ? buttonStyle : disabledBStyle}
          onClick={() => setPredictionEnabled(!predictionEnabled)}
        >
          <LucideIcon icon={Brain} title="Toggle AI suggestion" />
        </button>
        <button
          type="submit"
          form="editorForm"
          disabled={isSaving}
          class={saved ? savedBStyle : submitBStyle}
        >
          <LucideIcon icon={CloudUpload} title="Submit" />
        </button>
        {post && (
          <IconLink
            href={`/posts/${post.date}/preview`}
            target="_blank"
            icon={Eye}
            title="Open the saved version"
            class={buttonStyle}
          />
        )}
        {autosaveFailed && (
          <span role="alert" class={css({ color: 'red.700' })}>
            Changes are not backed up in this browser
          </span>
        )}
      </div>
      {/* Always there, as another <div> would take the place of the panes */}
      <div role="status">
        {restored && (
          <Notice type="info">
            <p class={noticeStyle}>
              <span>
                Restored unsaved changes from{' '}
                {new Date(restored.storedAt).toLocaleString('ja-JP')}.
                {restored.isOutdated &&
                  ' The post has been saved elsewhere since then. Submitting will overwrite that version.'}
              </span>
              <button
                type="button"
                class={discardBStyle}
                onClick={discardDraft}
              >
                Discard
              </button>
            </p>
          </Notice>
        )}
      </div>
      {errors.length > 0 && (
        <ul role="alert" class={errorStyle}>
          {errors.map((error) => (
            <li key={error} class={css({ listStyleType: 'disc' })}>
              {error}
            </li>
          ))}
        </ul>
      )}
      <div class={layoutStyle}>
        <form
          id="editorForm"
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
              readOnly={isSaving}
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
              onSelectionChange={() => {
                // Suggestions belong to where the cursor was
                predictor.cancel()
                setPrediction('')
              }}
              class={editorStyle}
            />
          </div>
        </form>
        <Preview blocks={blocks} paneRef={previewPaneRef} />
      </div>
    </>
  )
}
