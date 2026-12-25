import { useEffect, useState } from 'hono/jsx'
import { ChevronDown } from 'lucide'
import * as v from 'valibot'
import { css, cx } from '../../styled-system/css'
import type { SelectableModel } from '../lib/aiModels'
import { LucideIcon } from './lucideIcon'

const modelListSchema = v.object({
  models: v.array(
    v.object({
      name: v.string(),
      reasoning: v.boolean(),
      released: v.string(),
      retires: v.nullable(v.string()),
      dailyUses: v.nullable(v.number()),
    }),
  ),
  selected: v.string(),
})

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumSignificantDigits: 2,
})

const shortName = (name: string) => name.split('/').at(-1) ?? name

const optionLabel = ({ name, released, retires, dailyUses }: SelectableModel) =>
  [
    shortName(name),
    released.slice(0, 7),
    dailyUses === null
      ? 'unlimited'
      : `~${compactNumber.format(dailyUses)}/day`,
    ...(retires ? [`retires ${retires}`] : []),
  ].join(' · ')

export const ModelPicker = ({
  unavailableModel,
  predictionError,
  onChange,
}: {
  unavailableModel: string | null
  predictionError: string
  onChange: () => void
}) => {
  const [models, setModels] = useState<SelectableModel[]>([])
  const [selected, setSelected] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/ai-models')
        const list = v.parse(modelListSchema, await res.json())
        setModels(list.models)
        setSelected(list.selected)
        if (list.models.length === 0) setError('Failed to load AI models')
      } catch (e) {
        console.error(e)
        setError('Failed to load AI models')
      }
    }
    load()
  }, [])

  const select = async (name: string) => {
    setIsSaving(true)
    setError('')
    setSelected(name)
    onChange()
    try {
      const res = await fetch('/api/ai-models', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) throw new Error(`Failed to save AI model: ${res.status}`)
    } catch (e) {
      console.error(e)
      setSelected(selected)
      setError('Failed to save AI model')
    } finally {
      setIsSaving(false)
    }
  }

  const wrapperStyle = css({
    position: 'relative',
    alignSelf: 'stretch',
    flexGrow: '1',
    minW: '0',
  })
  // The native arrow ignores the padding, so draw our own
  const selectStyle = css({
    appearance: 'none',
    w: 'full',
    h: 'full',
    p: '2',
    pr: '9',
    textOverflow: 'ellipsis',
    rounded: 'lg',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    bg: 'neutral.50',
    transition: 'colors',
    _focusVisible: {
      outline: 'none',
      borderColor: 'neutral.400',
    },
  })
  const arrowStyle = css({
    position: 'absolute',
    right: '3',
    top: '[50%]',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
  })
  const noticeStyle = css({ color: 'red.700' })

  const isListed = models.some((model) => model.name === selected)
  const notice =
    error ||
    predictionError ||
    (unavailableModel &&
      `${shortName(unavailableModel)} is unavailable. Using the default model`)
  // Shown in the closed picker instead of a model, but not offered as a choice
  const placeholder =
    notice || (!isListed && (selected ? shortName(selected) : 'Loading'))

  return (
    <>
      <label for="aiModel">Model</label>
      <div class={wrapperStyle}>
        <select
          id="aiModel"
          class={cx(selectStyle, notice && noticeStyle)}
          value={placeholder ? '' : selected}
          disabled={isSaving || models.length === 0}
          onChange={(e) => select((e.target as HTMLSelectElement).value)}
        >
          {placeholder && (
            <option value="" disabled hidden>
              {placeholder}
            </option>
          )}
          {models.map((model) => (
            <option key={model.name} value={model.name}>
              {optionLabel(model)}
            </option>
          ))}
        </select>
        <LucideIcon
          icon={ChevronDown}
          title=""
          aria-hidden="true"
          class={arrowStyle}
        />
      </div>
    </>
  )
}
