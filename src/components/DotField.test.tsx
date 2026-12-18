import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DotField } from './DotField.tsx'

describe('DotField', () => {
  it('is hidden from assistive technology', () => {
    const { container } = render(<DotField />)
    expect(container.querySelector('.dot-field')).toHaveProperty('ariaHidden', 'true')
  })
})
