import { Trash } from 'lucide'
import { css } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import { clearDraft } from '../lib/draft'
import { releaseLeaveGuard } from '../lib/leaveGuard.client'
import { warnIfNotPurged } from '../lib/purgeWarning'
import { alertFailure, send } from '../lib/send'

export const DeletePostButton = ({ id }: { id: number }) => {
  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this post?')) {
      try {
        warnIfNotPurged(await send(`/api/posts/${id}`, { method: 'DELETE' }))
      } catch (e) {
        alertFailure('Failed to delete the post', e)
        return
      }
      // Do not ask about unsaved changes of the deleted post
      releaseLeaveGuard()
      clearDraft(id)
      window.location.replace('/dashboard')
    }
  }

  const buttonStyle = css({
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    borderWidth: '1px',
    borderColor: 'red.500',
    rounded: 'sm',
    py: '1',
    px: '2',
    fontSize: 'sm',
    fontWeight: 'medium',
    cursor: 'pointer',
    transition: 'colors',
    color: 'red.500',
    _hover: {
      color: 'neutral.50',
      bg: 'red.500',
    },
  })

  return (
    <button type="button" onClick={() => handleDelete(id)} class={buttonStyle}>
      <LucideIcon icon={Trash} title="Delete Post" /> DELETE POST
    </button>
  )
}
