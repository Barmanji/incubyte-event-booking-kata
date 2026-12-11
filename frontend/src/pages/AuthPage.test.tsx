import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthPage } from './AuthPage'

const signIn = vi.fn().mockResolvedValue(undefined)
vi.mock('@/context/auth', () => ({ useAuth: () => ({ user: null, signIn }) }))
vi.mock('@/api/auth', () => ({ register: vi.fn().mockResolvedValue({}) }))

beforeEach(() => signIn.mockClear())

it('lets an existing account submit its password without imposing registration rules', async () => {
  render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await waitFor(() => expect(signIn).toHaveBeenCalledWith({ email: 'user@example.com', password: 'short' }))
})

it('shows the login form after registration succeeds and the user follows the sign-in link', async () => {
  render(<MemoryRouter initialEntries={['/register']}><Routes>
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/login" element={<AuthPage mode="login" />} />
  </Routes></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Example User' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await screen.findByText('Account created')
  fireEvent.click(screen.getByRole('link', { name: 'Go to sign in' }))
  expect(await screen.findByLabelText('Email')).toBeInTheDocument()
})
