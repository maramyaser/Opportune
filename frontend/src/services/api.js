
import {
  api,
  login as cookieLogin,
  logout as cookieLogout,
  restoreSession,
} from './session'

// ========================================
// SESSION RESTORATION
// ========================================

export { restoreSession }

// ========================================
// AUTHENTICATION
// ========================================

// Login using username/email and password.
// The session manager handles access tokens
// and HttpOnly refresh cookies.
export async function login(username, password) {
  return cookieLogin(username, password)
}

// Register a new account.
export async function register(
  username,
  email,
  password,
  privacyAccepted
) {
  const response = await api.post('/auth/register/', {
    username,
    email,
    password,
    privacy_policy_accepted: privacyAccepted === true,
  })

  return response.data
}

// Logout and revoke the refresh token.
export async function logout() {
  return cookieLogout()
}

// Verify account email using a six-digit code.
export async function verifyEmail(username, email, code) {
  const response = await api.post(
    '/auth/verify-email/',
    {
      username,
      email,
      code,
    }
  )

  return response.data
}

// Request another account verification code.
export async function resendVerificationCode(
  username,
  email
) {
  const response = await api.post(
    '/auth/resend-verification/',
    {
      username,
      email,
    }
  )

  return response.data
}

// ========================================
// PASSWORD RESET
// ========================================

// Request a password reset email.
export async function requestPasswordReset(email) {
  const response = await api.post(
    '/auth/password-reset/request/',
    { email }
  )

  return response.data
}

// Confirm password reset with new password.
export async function confirmPasswordReset(
  uid,
  token,
  newPassword
) {
  const response = await api.post(
    '/auth/password-reset/confirm/',
    {
      uid,
      token,
      new_password: newPassword,
    }
  )

  return response.data
}

// ========================================
// OPPORTUNITIES
// ========================================

// Get opportunities belonging to the user.
export async function getOpportunities() {
  const response = await api.get('/opportunities/')

  return response.data
}

// Extract opportunity details from URL or text.

export async function extractOpportunity({
  url,
  text,
  image,
} = {}) {
  const cleanUrl = url?.trim() || ''
  const cleanText = text?.trim() || ''

  const inputCount = [
    Boolean(cleanUrl),
    Boolean(cleanText),
    Boolean(image),
  ].filter(Boolean).length

  if (inputCount !== 1) {
    throw new Error(
      'Provide only one URL, text, or image.'
    )
  }

  let payload
  let config = {
    timeout: 90000,
  }

  // Image extraction.
  if (image) {
    payload = new FormData()
    payload.append('image', image)

    config.headers = {
      'Content-Type': undefined,
    }
  }

  // URL extraction.
  else if (cleanUrl) {
    payload = {
      url: cleanUrl,
    }
  }

  // Pasted text extraction.
  else {
    payload = {
      text: cleanText,
    }
  }

  const response = await api.post(
    '/opportunities/extract/',
    payload,
    config
  )

  return response.data
}


// Save a new opportunity.
export async function createOpportunity(opportunity) {
  const response = await api.post(
    '/opportunities/',
    opportunity
  )

  return response.data
}

// Update an existing opportunity.
export async function updateOpportunity(id, updates) {
  const response = await api.patch(
    `/opportunities/${id}/`,
    updates
  )

  return response.data
}

// Delete an opportunity.
export async function deleteOpportunity(id) {
  await api.delete(`/opportunities/${id}/`)
}

// ========================================
// EMAIL DEADLINE REMINDERS
// ========================================

// Get reminder preferences.
export async function getEmailReminderPreferences() {
  const response = await api.get(
    '/reminders/preferences/'
  )

  return response.data
}

// Request verification for the saved email.
export async function requestEmailVerification() {
  const response = await api.post(
    '/reminders/request-verification/'
  )

  return response.data
}

// Update reminder preferences.
export async function patchEmailReminderPreferences(
  payload
) {
  const response = await api.patch(
    '/reminders/preferences/',
    payload
  )

  return response.data
}

// Disconnect email reminders.
export async function disconnectEmailReminders() {
  const response = await api.post(
    '/reminders/disconnect/'
  )

  return response.data
}

// ========================================
// REMINDER SETTINGS
// ========================================

// Get all current reminder preferences.
export async function getReminderPreferences() {
  const response = await api.get(
    '/reminders/preferences/'
  )

  return response.data
}

// Update reminder preferences.
export async function updateReminderPreferences(data) {
  const response = await api.patch(
    '/reminders/preferences/',
    data
  )

  return response.data
}

// Request a verification code for a reminder email.
export async function requestReminderVerification(email) {
  const response = await api.post(
    '/reminders/request-verification/',
    { email }
  )

  return response.data
}

// Verify a reminder email with a six-digit code.
export async function verifyReminderEmail(email, code) {
  const response = await api.post(
    '/reminders/verify/',
    {
      email,
      code,
    }
  )

  return response.data
}

// Disconnect the reminder email.
export async function disconnectReminderEmail() {
  const response = await api.post(
    '/reminders/disconnect/'
  )

  return response.data
}


/* =========================================
   PERSONAL NOTES API
========================================= */

export async function getNotes() {
  const response = await api.get('/notes/')
  return response.data
}

export async function createNote(payload) {
  const response = await api.post('/notes/', payload)
  return response.data
}

export async function updateNote(id, payload) {
  const response = await api.patch(`/notes/${id}/`, payload)
  return response.data
}

export async function deleteNote(id) {
  await api.delete(`/notes/${id}/`)
}


// ========================================
// DEFAULT EXPORT
// ========================================

// Reuse the cookie-aware Axios instance
// in any component that needs direct API calls.
export default api

