import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthPage } from './AuthPage'

const signIn = vi.fn().mockResolvedValue(undefined)
vi.mock('@/context/auth', () => ({ useAuth: () => ({ user: null, signIn }) }))

beforeEach(() => signIn.mockClear())

it('lets an existing account submit its password without imposing registration rules', async () => {
  render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await waitFor(() => expect(signIn).toHaveBeenCalledWith({ email: 'user@example.com', password: 'short' }))
})
