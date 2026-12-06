import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { kstAt, kstDay, kstPeriod } from '../content/kst'
import { EventTime } from './EventTime'

describe('EventTime', () => {
  it('converts an official time of day to the user’s time zone', () => {
    render(<EventTime date={kstAt('2026-12-29', '18:00', 'By Tuesday 29 December 2026, 18:00')} timeZone="Asia/Kolkata" />)
    expect(screen.getByText('Korea time (KST)')).toBeInTheDocument()
    // 18:00 in Korea is 14:30 in India; the format follows the user's locale.
    const local = screen.getByText(/Your time:/)
    expect(local).toHaveTextContent(/\b29\b/)
    expect(local).toHaveTextContent(/(02:30 PM|14:30).*GMT\+5:30/)
  })

  it('converts only the end of a period whose start has no official time', () => {
    render(<EventTime date={kstPeriod({ ymd: '2026-12-02' }, { ymd: '2026-12-23', hhmm: '18:00' }, 'Until 23 December 2026, 18:00')} timeZone="Asia/Kolkata" />)
    const local = screen.getByText(/Your time:/)
    expect(local).toHaveTextContent(/until .*\b23\b.*(02:30 PM|14:30)/)
    expect(local).not.toHaveTextContent(/–/)
  })

  it('shows no conversion for whole days or for users in Korea', () => {
    const { unmount } = render(<EventTime date={kstDay('2026-10-16', 'By Friday 16 October 2026')} timeZone="Asia/Kolkata" />)
    expect(screen.queryByText(/Your time:/)).not.toBeInTheDocument()
    expect(screen.queryByText('Korea time (KST)')).not.toBeInTheDocument()
    unmount()
    render(<EventTime date={kstAt('2026-12-29', '18:00', 'By Tuesday 29 December 2026, 18:00')} timeZone="Asia/Seoul" />)
    expect(screen.queryByText(/Your time:/)).not.toBeInTheDocument()
  })
})
