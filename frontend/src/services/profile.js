
import { api } from './session'

// Retrieve the authenticated user's profile.
export async function getProfile({ signal } = {}) {
  const response = await api.get('/profile/', {
    timeout: 15000,
    signal,
  })

  return response.data
}

// Update the authenticated user's profile.
export async function updateProfile(profile, { signal } = {}) {
  const response = await api.patch(
    '/profile/',
    profile,
    {
      timeout: 15000,
      signal,
    }
  )

  return response.data
}
