import { describe, expect, it } from 'vitest'
import type { DeadlineFields } from '../../domain/deadlines'
import { CHECK_ID, deadlineFormChanged, deadlineFormDirty, deadlineFormProblems, emptyDeadlineForm, fromDeadlineForm, ownDeadlineFields, toDeadlineForm } from './deadlineForm'

const saved: DeadlineFields = {
  kind: 'milestone',
  title: 'All documents ready',
  description: 'Originals and copies.',
  dueDate: '2027-01-15',
  dueTime: '18:00',
  timezone: 'Asia/Kolkata',
  eventId: null,
  sourceId: null,
  programme: null,
  applicationYear: null,
  track: null,
  countryCode: null,
  institutionId: 'kaist',
  relatedTaskId: null,
  relatedDocumentId: null,
  status: 'completed',
  reminderEnabled: false,
}

describe('the own-deadline form', () => {
  it('holds a deadline as text and gives it back unchanged', () => {
    const form = toDeadlineForm(saved)
    expect(form).toEqual({
      title: 'All documents ready',
      dueDate: '2027-01-15',
      dueTime: '18:00',
      timezone: 'Asia/Kolkata',
      description: 'Originals and copies.',
      relatedTaskId: '',
      relatedDocumentId: '',
      institutionId: 'kaist',
    })
    expect(fromDeadlineForm(saved, form)).toEqual(saved)
    expect(deadlineFormChanged(saved, form)).toBe(false)
  })

  it('trims text, reads empty boxes as not given and an empty time as the whole day; keeps kind, status and reminder', () => {
    const next = fromDeadlineForm(saved, { ...toDeadlineForm(saved), title: '  Ready  ', description: '   ', dueTime: '', institutionId: '', relatedTaskId: 'gksu-2027--x' })
    expect(next).toMatchObject({ title: 'Ready', description: null, dueTime: null, institutionId: null, relatedTaskId: 'gksu-2027--x', kind: 'milestone', status: 'completed', reminderEnabled: false })
    expect(deadlineFormChanged(saved, { ...toDeadlineForm(saved), title: 'All documents ready  ' })).toBe(false)
    expect(deadlineFormChanged(saved, { ...toDeadlineForm(saved), dueTime: '' })).toBe(true)
  })

  it('makes a new own deadline, active, with the reminder as ticked', () => {
    const fields = ownDeadlineFields('personal', { ...emptyDeadlineForm('Asia/Seoul'), title: 'Call the embassy', dueDate: '2026-12-20' }, true)
    expect(fields).toMatchObject({ kind: 'personal', title: 'Call the embassy', dueDate: '2026-12-20', dueTime: null, timezone: 'Asia/Seoul', status: 'active', reminderEnabled: true, eventId: null })
    expect(deadlineFormProblems(CHECK_ID, fields)).toEqual([])
  })

  it('asks for a title and a date in plain words, in the order of the form', () => {
    const fields = ownDeadlineFields('personal', { ...emptyDeadlineForm('Asia/Kolkata'), dueTime: '25:00' }, true)
    expect(deadlineFormProblems(CHECK_ID, fields)).toEqual([
      { field: 'title', message: 'Give your deadline a title.' },
      { field: 'dueDate', message: 'Choose a date.' },
      { field: 'dueTime', message: 'Enter a time such as 18:00.' },
    ])
    expect(deadlineFormProblems(CHECK_ID, { ...fields, title: 'x', dueDate: '2027-02-30', dueTime: null })).toEqual([{ field: 'dueDate', message: 'Enter a real date.' }])
  })

  it('counts a new form as typed in only when something besides the zone is filled', () => {
    expect(deadlineFormDirty(emptyDeadlineForm('Asia/Kolkata'))).toBe(false)
    expect(deadlineFormDirty({ ...emptyDeadlineForm('Asia/Kolkata'), title: ' ' })).toBe(false)
    expect(deadlineFormDirty({ ...emptyDeadlineForm('Asia/Kolkata'), dueDate: '2027-01-01' })).toBe(true)
  })
})
