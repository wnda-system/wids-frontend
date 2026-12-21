import { render, screen } from '@testing-library/react'
import { CONFIDENCE_LABEL, ConfidenceBadge, StatusChip } from './badges'
import type { Confidence } from '@/api/types'

const expected: Record<Confidence, string> = {
  rule: 'red',
  info: 'amber',
  low: 'slate',
  normal: 'blue',
  system: 'purple',
}

describe('ConfidenceBadge', () => {
  it.each(Object.entries(expected))('%s uses the %s palette', (confidence, colour) => {
    render(<ConfidenceBadge confidence={confidence as Confidence} />)
    const el = screen.getByText(CONFIDENCE_LABEL[confidence as Confidence])
    expect(el.className).toContain(`text-${colour}-`)
    expect(el.className).toContain(`bg-${colour}-`)
  })
})

describe('StatusChip', () => {
  it('shows false_positive without the underscore', () => {
    render(<StatusChip status="false_positive" />)
    expect(screen.getByText('false positive')).toBeInTheDocument()
  })
})
