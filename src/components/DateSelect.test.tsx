import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { joinDate, splitDate, yearList, type DatePartsState } from './dateParts'
import { DateSelect } from './DateSelect'

function Harness({ initial = '', onValue }: { initial?: string; onValue?: (value: string, state: DatePartsState) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <DateSelect
        id="dob"
        groupLabel="Date of birth"
        value={value}
        years={{ from: 1990, to: 2026 }}
        onChange={(v, s) => {
          setValue(v)
          onValue?.(v, s)
        }}
      />
      <output data-testid="value">{value}</output>
      <button type="button" onClick={() => setValue('')}>
        Reset
      </button>
    </>
  )
}

describe('date parts', () => {
  it('split a stored date and join three choices back', () => {
    expect(splitDate('2003-08-14')).toEqual({ day: '14', month: '8', year: '2003' })
    expect(splitDate('')).toEqual({ day: '', month: '', year: '' })
    expect(splitDate('2003-02-30')).toEqual({ day: '', month: '', year: '' })
    expect(joinDate({ day: '14', month: '8', year: '2003' })).toEqual({ state: 'complete', value: '2003-08-14' })
    expect(joinDate({ day: '', month: '8', year: '2003' })).toEqual({ state: 'partial', value: '' })
    expect(joinDate({ day: '', month: '', year: '' })).toEqual({ state: 'empty', value: '' })
    expect(joinDate({ day: '29', month: '2', year: '2003' })).toEqual({ state: 'impossible', value: '' })
    expect(joinDate({ day: '29', month: '2', year: '2004' })).toEqual({ state: 'complete', value: '2004-02-29' })
  })

  it('list years in either order', () => {
    expect(yearList(2001, 2003, 'newest-first')).toEqual([2003, 2002, 2001])
    expect(yearList(2001, 2003, 'oldest-first')).toEqual([2001, 2002, 2003])
  })
})

describe('DateSelect', () => {
  it('picks a date from three lists, newest year first, and sends it only when complete', async () => {
    const user = userEvent.setup()
    const onValue = vi.fn()
    render(<Harness onValue={onValue} />)
    expect(screen.getByRole('group', { name: 'Date of birth' })).toBeInTheDocument()
    const year = screen.getByRole('combobox', { name: 'Year' })
    const years = Array.from((year as HTMLSelectElement).options).map((o) => o.textContent)
    expect(years.slice(0, 3)).toEqual(['Year', '2026', '2025'])

    await user.selectOptions(year, '2003')
    expect(onValue).toHaveBeenLastCalledWith('', 'partial')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Month' }), 'August')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Day' }), '14')
    expect(onValue).toHaveBeenLastCalledWith('2003-08-14', 'complete')
    expect(screen.getByTestId('value')).toHaveTextContent('2003-08-14')
  })

  it('keeps a part-picked date while the value is empty, and says when a day doesn’t exist', async () => {
    const user = userEvent.setup()
    render(<Harness initial="2003-08-14" />)
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveValue('8')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Day' }), '31')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Month' }), 'June')
    expect(screen.getByTestId('value')).toHaveTextContent('')
    expect(screen.getByRole('combobox', { name: 'Day' })).toHaveValue('31')
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('2003')
    expect(screen.getByText('June 2003 has no day 31. Choose another day.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Day' })).toHaveAttribute('aria-invalid', 'true')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Day' }), '30')
    expect(screen.getByTestId('value')).toHaveTextContent('2003-06-30')
    expect(screen.queryByText(/has no day/)).not.toBeInTheDocument()
  })

  it('takes a new value from outside', async () => {
    const user = userEvent.setup()
    render(<Harness initial="2003-08-14" />)
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByRole('combobox', { name: 'Day' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('')
  })

  it('still shows a stored year outside the range', () => {
    render(<DateSelect id="d" value="1985-01-02" years={{ from: 1990, to: 2026 }} onChange={() => {}} />)
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('1985')
  })
})
