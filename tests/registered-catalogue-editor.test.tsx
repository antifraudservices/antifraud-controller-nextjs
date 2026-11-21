// Flow contract: reuse shared test fixtures and canonical types; do not introduce duplicated literals.
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RegisteredControllerCatalogue } from '../src/components/RegisteredControllerCatalogue'

vi.mock('../src/components/FirebasePhoneSignIn', () => {
  const getToken = async () => 'test-controller-session'
  return { FirebasePhoneSignIn: ({ children }: { children: (token: typeof getToken) => React.ReactNode }) => children(getToken) }
})

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('withdraws only the selected resource and displays its returned historical version', async () => {
  const product = { id: 'tracker', type: 'Product', name: 'Tracker' }
  const service = { ...product, type: 'Service', name: 'Tracker support' }
  const send = vi.fn()
    .mockResolvedValueOnce(Response.json({ offerings: [product, service] }))
    .mockResolvedValueOnce(Response.json({ total: 1 }))
    .mockResolvedValueOnce(Response.json({ offerings: [service] }))
    .mockResolvedValueOnce(Response.json({ versions: [
      { offering: product, versionId: 'v1', status: 'withdrawn' },
    ] }))
  vi.stubGlobal('fetch', send)
  vi.stubGlobal('confirm', () => true)
  render(<RegisteredControllerCatalogue firebase={{ apiKey: '', authDomain: '', projectId: '', appId: '' }} virtualPhoneTest />)
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw Tracker' }))
  expect(await screen.findByText('Offering withdrawn.')).toBeVisible()
  expect(await screen.findByRole('region', { name: 'Offering history' })).toHaveTextContent('v1')
  expect(screen.getByText(service.name)).toBeVisible()
  expect(send.mock.calls[1][1].method).toBe('DELETE')
  expect(JSON.parse(send.mock.calls[1][1].body)).toMatchObject({ id: product.id, type: product.type })
})
