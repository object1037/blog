import { useEffect, useState } from 'hono/jsx'
import * as v from 'valibot'
import { css } from '../../styled-system/css'
import type { SelectableModel } from '../lib/aiModels'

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
  onChange,
}: {
  unavailableModel: string | null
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

  const select = async (target: HTMLSelectElement) => {
    const name = target.value
    setIsSaving(true)
    setError('')
    try {
      const res = await fetch('/api/ai-models', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) throw new Error(`Failed to save AI model: ${res.status}`)
      setSelected(name)
      onChange()
    } catch (e) {
      console.error(e)
      target.value = selected
      setError('Failed to save AI model')
    } finally {
      setIsSaving(false)
    }
  }

  const wrapperStyle = css({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2',
    mb: '3',
    fontSize: 'sm',
  })
  const selectStyle = css({
    maxW: 'full',
    p: '2',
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
  const noticeStyle = css({ color: 'red.700' })

  const isListed = models.some((model) => model.name === selected)
  const notice =
    error ||
    (unavailableModel &&
      `${shortName(unavailableModel)} is unavailable. Using the default model`)

  return (
    <div class={wrapperStyle}>
      <label for="aiModel">AI model</label>
      <select
        id="aiModel"
        class={selectStyle}
        disabled={isSaving || models.length === 0}
        onChange={(e) => select(e.target as HTMLSelectElement)}
      >
        {!isListed && (
          <option value={selected} selected>
            {selected ? shortName(selected) : 'Loading'}
          </option>
        )}
        {models.map((model) => (
          <option
            key={model.name}
            value={model.name}
            selected={model.name === selected}
          >
            {optionLabel(model)}
          </option>
        ))}
      </select>
      {notice && (
        <span role="status" class={noticeStyle}>
          {notice}
        </span>
      )}
    </div>
  )
}
