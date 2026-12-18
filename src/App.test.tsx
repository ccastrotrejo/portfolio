import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App.tsx'
import { person, projects, work } from './content.tsx'

describe('App', () => {
  it('introduces Carlos', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: person.name })).toBeTruthy()
  })

  it('lists every role', () => {
    render(<App />)
    const list = screen.getByRole('heading', { name: 'Work' }).nextElementSibling as HTMLElement
    expect(within(list).getAllByRole('listitem')).toHaveLength(work.length)
  })

  it('links from the introduction to the Building heading', () => {
    render(<App />)
    const jump = screen.getByRole('link', { name: 'Projects' })
    const heading = screen.getByRole('heading', { name: 'Building' })
    expect(jump.getAttribute('href')).toBe(`#${heading.id}`)
  })

  it('lists every project in Building and opens them without leaking the opener', () => {
    render(<App />)
    const building = screen.getByRole('region', { name: 'Building' })
    for (const project of projects) {
      // The title alone is the link, and screen readers hear that it opens a new tab.
      const link = within(building).getByRole('link', {
        name: new RegExp(`^${project.name}\\s?\\(opens in new tab\\)$`),
      })
      expect(link.getAttribute('href')).toBe(project.href)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })

  it('lists A4 Furniture Planner in Building', () => {
    render(<App />)
    const building = screen.getByRole('region', { name: 'Building' })
    const link = within(building).getByRole('link', {
      name: /^A4 Furniture Planner\s?\(opens in new tab\)$/,
    })
    expect(link.getAttribute('href')).toBe('https://apartment-planner-rust.vercel.app/')
    expect(link.closest('li')?.textContent).toContain('Open source')
  })

  it('keeps the email link in the same tab', () => {
    render(<App />)
    const email = screen.getByRole('link', { name: 'Email' })
    expect(email.getAttribute('href')).toBe(`mailto:${person.email}`)
    expect(email.hasAttribute('target')).toBe(false)
  })

  it('shows the local time after mounting', () => {
    render(<App />)
    expect(screen.getByText(new RegExp(`in ${person.city}$`))).toBeTruthy()
  })
})
