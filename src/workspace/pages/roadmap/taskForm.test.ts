import { describe, expect, it } from 'vitest'
import { GKSU_2027_TEMPLATE, planRoadmap } from '../../domain/roadmapTemplate'
import { emptyProfileFields } from '../../domain/profile'
import { CHECK_ID, fromTaskForm, ownTaskFields, taskFormChanged, taskFormProblems, toTaskForm } from './taskForm'

const template = planRoadmap(GKSU_2027_TEMPLATE, emptyProfileFields()).tasks[0]
const mine = ownTaskFields({ title: 'Call the school', description: '', stage: 'documents', priority: '', dueDate: '' })

describe('task forms', () => {
  it('a new own task: personal, not started, trimmed, empty boxes are null', () => {
    expect(ownTaskFields({ title: '  Call  ', description: '  Ask for the rank letter ', stage: 'documents', priority: 'high', dueDate: '2027-01-02' })).toEqual({
      roadmapId: null,
      templateItemId: null,
      templateHash: null,
      origin: 'custom',
      title: 'Call',
      description: 'Ask for the rank letter',
      stage: 'documents',
      requirement: 'personal',
      needsReview: false,
      status: 'not-started',
      priority: 'high',
      startDate: null,
      dueDate: '2027-01-02',
      notApplicableReason: null,
      privateNote: null,
    })
    expect(taskFormProblems(CHECK_ID, mine)).toEqual([])
  })

  it('reads a task into the form and back without change', () => {
    expect(fromTaskForm(template.fields, toTaskForm(template.fields))).toEqual(template.fields)
    expect(taskFormChanged(template.fields, toTaskForm(template.fields))).toBe(false)
    expect(taskFormChanged(mine, { ...toTaskForm(mine), title: 'Call the school ' })).toBe(false)
    expect(taskFormChanged(mine, { ...toTaskForm(mine), privateNote: 'x' })).toBe(true)
  })

  it('keeps the checklist’s title, description and stage on a template task', () => {
    const next = fromTaskForm(template.fields, { ...toTaskForm(template.fields), title: 'Mine', description: 'Mine', stage: 'arrival' })
    expect(next).toMatchObject({ title: template.fields.title, description: null, stage: template.fields.stage })
  })

  it('keeps a reason only with Not applicable', () => {
    const values = { ...toTaskForm(template.fields), notApplicableReason: ' Not for me ' }
    expect(fromTaskForm(template.fields, { ...values, status: 'not-applicable' }).notApplicableReason).toBe('Not for me')
    expect(fromTaskForm(template.fields, { ...values, status: 'waiting' }).notApplicableReason).toBeNull()
  })

  it('names problems in the order of the form, an empty title in plain words', () => {
    const fields = fromTaskForm(mine, { ...toTaskForm(mine), title: '', startDate: '2027-02-02', dueDate: '2027-02-01', privateNote: 'x'.repeat(2001) })
    expect(taskFormProblems(CHECK_ID, fields)).toEqual([
      { field: 'title', message: 'Give your task a title.' },
      { field: 'dueDate', message: 'The due date can’t be before the start date.' },
      { field: 'privateNote', message: 'Use 1 to 2000 characters, without spaces at the start or end.' },
    ])
  })
})
