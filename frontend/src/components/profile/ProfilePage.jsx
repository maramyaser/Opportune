
import { useEffect, useRef, useState } from 'react'

import {
  UserRound,
  GraduationCap,
  BriefcaseBusiness,
  Target,
  Trophy,
  Award,
  Wallet,
  HeartHandshake,
  Bookmark,
  Globe,
  Languages,
  Sparkles,
  Save,
  Check,
  X,
  Plus,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'

import {
  getProfile,
  updateProfile,
} from '../../services/profile'

import './ProfilePage.css'

// ========================================
// PROFILE CONFIGURATION
// ========================================

const EMPTY_PROFILE = {
  username: '',
  email: '',
  first_name: '',
  last_name: '',
  country: '',
  nationality: '',
  education_level: '',
  field_of_study: '',
  skills: [],
  interests: [],
  opportunity_types: [],
  preferred_locations: [],
  work_arrangement: 'any',
  funding_preference: 'any',
  preferred_languages: [],
}

const EDITABLE_FIELDS = [
  'first_name',
  'last_name',
  'country',
  'nationality',
  'education_level',
  'field_of_study',
  'skills',
  'interests',
  'opportunity_types',
  'preferred_locations',
  'work_arrangement',
  'funding_preference',
  'preferred_languages',
]

const EDUCATION_LEVELS = [
  { value: '', label: 'Select education level' },
  { value: 'high_school', label: 'High school' },
  { value: 'undergraduate', label: 'Undergraduate' },
  { value: 'graduate', label: 'Graduate' },
  { value: 'masters', label: "Master's" },
  { value: 'phd', label: 'PhD' },
  { value: 'professional', label: 'Professional' },
]

const OPPORTUNITY_TYPES = [
  {
    value: 'scholarship',
    label: 'Scholarships',
    icon: GraduationCap,
  },
  {
    value: 'internship',
    label: 'Internships',
    icon: BriefcaseBusiness,
  },
  {
    value: 'job',
    label: 'Jobs',
    icon: BriefcaseBusiness,
  },
  {
    value: 'fellowship',
    label: 'Fellowships',
    icon: Award,
  },
  {
    value: 'grant',
    label: 'Grants',
    icon: Wallet,
  },
  {
    value: 'competition',
    label: 'Competitions',
    icon: Trophy,
  },
  {
    value: 'volunteering',
    label: 'Volunteering',
    icon: HeartHandshake,
  },
  {
    value: 'other',
    label: 'Other',
    icon: Bookmark,
  },
]

const WORK_ARRANGEMENTS = [
  { value: 'any', label: 'Any arrangement' },
  { value: 'remote', label: 'Remote' },
  { value: 'on_site', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
]

const FUNDING_PREFERENCES = [
  { value: 'any', label: 'Any funding' },
  { value: 'fully_funded', label: 'Fully funded' },
  { value: 'paid', label: 'Paid opportunities' },
]

const SUGGESTED_LOCATIONS = [
  'Worldwide',
  'Rwanda',
  'Africa',
  'Europe',
  'Asia',
  'North America',
  'South America',
  'Oceania',
]

const SUGGESTED_LANGUAGES = [
  'English',
  'French',
  'Kinyarwanda',
  'Arabic',
  'Spanish',
  'German',
]

// ========================================
// UTILITIES
// ========================================

function normalizeProfile(data) {
  return {
    ...EMPTY_PROFILE,
    ...data,

    skills: Array.isArray(data?.skills)
      ? data.skills
      : [],

    interests: Array.isArray(data?.interests)
      ? data.interests
      : [],

    opportunity_types: Array.isArray(
      data?.opportunity_types
    )
      ? data.opportunity_types
      : [],

    preferred_locations: Array.isArray(
      data?.preferred_locations
    )
      ? data.preferred_locations
      : [],

    preferred_languages: Array.isArray(
      data?.preferred_languages
    )
      ? data.preferred_languages
      : [],
  }
}

function buildProfilePayload(profile) {
  return Object.fromEntries(
    EDITABLE_FIELDS.map((field) => [
      field,
      typeof profile[field] === 'string'
        ? profile[field].trim()
        : profile[field],
    ])
  )
}

function calculateCompletion(profile) {
  // Matches the backend is_complete property.
  const requirements = [
    Boolean(profile.country?.trim()),
    Boolean(profile.education_level),
    Boolean(profile.field_of_study?.trim()),
    profile.opportunity_types.length > 0,
  ]

  return Math.round(
    (
      requirements.filter(Boolean).length /
      requirements.length
    ) * 100
  )
}

function getErrorMessage(error) {
  const data = error?.response?.data

  if (typeof data?.detail === 'string') {
    return data.detail
  }

  if (data && typeof data === 'object') {
    const messages = Object.entries(data)
      .map(([field, message]) => {
        const label = field.replaceAll('_', ' ')

        if (Array.isArray(message)) {
          return `${label}: ${message.join(', ')}`
        }

        if (typeof message === 'string') {
          return `${label}: ${message}`
        }

        return `${label}: Please check this field.`
      })

    if (messages.length) {
      return messages.join(' | ')
    }
  }

  return 'Something went wrong. Please try again.'
}

// ========================================
// TAG INPUT COMPONENT
// ========================================

function TagInput({
  id,
  label,
  values,
  onChange,
  placeholder,
  suggestions = [],
  maxItems = 20,
  maxLength = 100,
  disabled = false,
}) {
  const [inputValue, setInputValue] = useState('')
  const [inputError, setInputError] = useState('')

  const addTag = (rawValue = inputValue) => {
    if (disabled) return

    setInputError('')

    const candidates = rawValue
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)

    if (!candidates.length) return

    const next = [...values]

    for (const candidate of candidates) {
      if (candidate.length > maxLength) {
        setInputError(
          `Each entry must be ${maxLength} characters or fewer.`
        )
        return
      }

      const exists = next.some(
        (value) =>
          value.toLowerCase() ===
          candidate.toLowerCase()
      )

      if (exists) continue

      if (next.length >= maxItems) {
        setInputError(
          `You can add up to ${maxItems} entries.`
        )
        return
      }

      next.push(candidate)
    }

    onChange(next)
    setInputValue('')
  }

  const removeTag = (tag) => {
    if (disabled) return

    setInputError('')

    onChange(
      values.filter((value) => value !== tag)
    )
  }

  const handleKeyDown = (event) => {
    if (
      event.key === 'Enter' ||
      event.key === ','
    ) {
      event.preventDefault()
      addTag()
    }
  }

  return (
    <div className="profile-field">
      <label htmlFor={id}>{label}</label>

      <div className="profile-tag-input">
        <div className="profile-tags">
          {values.map((value) => (
            <span
              key={value}
              className="profile-tag"
            >
              {value}

              <button
                type="button"
                aria-label={`Remove ${value}`}
                onClick={() => removeTag(value)}
                disabled={disabled}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>

        <div className="profile-tag-entry">
          <input
            id={id}
            type="text"
            value={inputValue}
            placeholder={placeholder}
            onChange={(event) =>
              setInputValue(event.target.value)
            }
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (inputValue.trim()) {
                addTag()
              }
            }}
            maxLength={maxLength * 3}
            disabled={disabled}
          />

          <button
            type="button"
            className="profile-tag-add"
            aria-label={`Add ${label.toLowerCase()}`}
            onClick={() => addTag()}
            disabled={
              disabled ||
              !inputValue.trim()
            }
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      <div className="profile-field-hint">
        Press Enter or + to add an entry.
        {' '}
        {values.length}/{maxItems}
      </div>

      {inputError && (
        <p
          className="profile-field-error"
          role="alert"
        >
          {inputError}
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="profile-suggestions">
          {suggestions
            .filter(
              (suggestion) =>
                !values.some(
                  (value) =>
                    value.toLowerCase() ===
                    suggestion.toLowerCase()
                )
            )
            .map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() =>
                  addTag(suggestion)
                }
                disabled={
                  disabled ||
                  values.length >= maxItems
                }
              >
                <Plus size={12} />
                {suggestion}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

// ========================================
// PROFILE SECTION COMPONENT
// ========================================

function ProfileSection({
  icon: Icon,
  title,
  description,
  children,
}) {
  return (
    <section className="profile-section">
      <div className="profile-section-heading">
        <div className="profile-section-icon">
          <Icon size={22} />
        </div>

        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      {children}
    </section>
  )
}

// ========================================
// MAIN PROFILE PAGE
// ========================================

export default function ProfilePage() {
  const [profile, setProfile] =
    useState(EMPTY_PROFILE)

  const [originalProfile, setOriginalProfile] =
    useState(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [loadAttempt, setLoadAttempt] =
    useState(0)

  const savingRef = useRef(false)
  const saveControllerRef = useRef(null)

  // ========================================
  // LOAD USER PROFILE
  // ========================================

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      setLoading(true)
      setError('')

      try {
        const data = await getProfile({
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        const normalized = normalizeProfile(data)

        setProfile(normalized)
        setOriginalProfile(normalized)

      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getErrorMessage(err)
        )

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      controller.abort()
    }
  }, [loadAttempt])

  // Cancel an active save if the page unmounts.
  useEffect(() => {
    return () => {
      saveControllerRef.current?.abort()
    }
  }, [])

  // ========================================
  // PROFILE STATE MANAGEMENT
  // ========================================

  const updateField = (field, value) => {
    if (savingRef.current) return

    setProfile((current) => ({
      ...current,
      [field]: value,
    }))

    setNotice('')
    setError('')
  }

  const toggleOpportunityType = (type) => {
    if (savingRef.current) return

    setProfile((current) => ({
      ...current,
      opportunity_types:
        current.opportunity_types.includes(type)
          ? current.opportunity_types.filter(
              (value) => value !== type
            )
          : [
              ...current.opportunity_types,
              type,
            ],
    }))

    setNotice('')
    setError('')
  }

  const completion =
    calculateCompletion(profile)

  const hasChanges =
    originalProfile !== null &&
    JSON.stringify(
      buildProfilePayload(profile)
    ) !==
    JSON.stringify(
      buildProfilePayload(originalProfile)
    )

  const resetChanges = () => {
    if (!originalProfile || savingRef.current) {
      return
    }

    setProfile(originalProfile)
    setError('')
    setNotice('')
  }

  // ========================================
  // SAVE PROFILE
  // ========================================

  const handleSave = async (event) => {
    event.preventDefault()

    if (
      savingRef.current ||
      loading ||
      !hasChanges
    ) {
      return
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    setNotice('')

    const controller = new AbortController()

    saveControllerRef.current = controller

    try {
      const payload =
        buildProfilePayload(profile)

      const data = await updateProfile(
        payload,
        {
          signal: controller.signal,
        }
      )

      if (controller.signal.aborted) return

      const normalized =
        normalizeProfile(data)

      setProfile(normalized)
      setOriginalProfile(normalized)

      setNotice(
        data.is_complete
          ? 'Profile saved! Your preferences are ready for opportunity discovery.'
          : 'Profile saved successfully. You can complete the remaining fields later.'
      )

    } catch (err) {
      if (controller.signal.aborted) return

      setError(
        getErrorMessage(err)
      )

    } finally {
      savingRef.current = false

      if (
        saveControllerRef.current === controller
      ) {
        saveControllerRef.current = null
      }

      if (!controller.signal.aborted) {
        setSaving(false)
      }
    }
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <div className="profile-page">
        <div
          className="profile-loading"
          role="status"
        >
          <LoaderCircle
            size={32}
            className="profile-spinner"
          />

          <h3>Loading your profile...</h3>

          <p>
            Getting your personal information
            and preferences.
          </p>
        </div>
      </div>
    )
  }

  // ========================================
  // INITIAL LOAD ERROR
  // ========================================

  if (!originalProfile && error) {
    return (
      <div className="profile-page">
        <div className="profile-load-error">
          <AlertCircle size={32} />

          <h3>
            Could not load your profile
          </h3>

          <p role="alert">{error}</p>

          <button
            type="button"
            className="primary-button"
            onClick={() =>
              setLoadAttempt(
                (attempt) => attempt + 1
              )
            }
          >
            <RefreshCw size={17} />
            Try again
          </button>
        </div>
      </div>
    )
  }

  const initials = (
    `${profile.first_name?.charAt(0) || ''}` +
    `${profile.last_name?.charAt(0) || ''}`
  ).toUpperCase()

  // ========================================
  // PROFILE INTERFACE
  // ========================================

  return (
    <div className="profile-page">

      {/* PAGE HEADER */}

      <header className="profile-page-header">
        <div className="profile-header-icon">
          <UserRound size={28} />
        </div>

        <div>
          <div className="profile-eyebrow">
            YOUR OPPORTUNE SPACE
          </div>

          <h1>My Profile</h1>

          <p>
            Tell us about yourself and the
            opportunities you want to discover.
          </p>
        </div>
      </header>

      {/* ACCOUNT OVERVIEW */}

      <div className="profile-account-card">
        <div className="profile-avatar">
          {initials || <UserRound size={32} />}
        </div>

        <div className="profile-account-info">
          <h2>
            {[
              profile.first_name,
              profile.last_name,
            ].filter(Boolean).join(' ') ||
              profile.username ||
              'Your profile'}
          </h2>

          <p>{profile.email}</p>

          <span className="profile-account-label">
            <ShieldCheck size={14} />
            Personal account
          </span>
        </div>

        <div className="profile-account-status">
          {completion === 100 ? (
            <>
              <Check size={16} />
              Profile complete
            </>
          ) : (
            <>
              <UserRound size={16} />
              Profile incomplete
            </>
          )}
        </div>
      </div>

      {/* PROFILE COMPLETION */}

      <div className="profile-completion-card">
        <div className="profile-completion-top">
          <div>
            <Sparkles size={18} />
            <strong>Profile completion</strong>
          </div>

          <strong>{completion}%</strong>
        </div>

        <div
          className="profile-progress-track"
          role="progressbar"
          aria-label="Profile completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completion}
        >
          <div
            className="profile-progress-fill"
            style={{
              width: `${completion}%`,
            }}
          />
        </div>

        <p>
          {completion === 100
            ? 'Your essential discovery preferences are complete.'
            : 'Add your country, education level, field of study and preferred opportunity types.'}
        </p>
      </div>

      {/* PROFILE FORM */}

      <form onSubmit={handleSave}>

        {/* PERSONAL INFORMATION */}

        <ProfileSection
          icon={UserRound}
          title="Personal information"
          description="Your basic personal and account details."
        >
          <div className="profile-grid">

            <div className="profile-field">
              <label htmlFor="profile-first-name">
                First name
              </label>

              <input
                id="profile-first-name"
                autoComplete="given-name"
                value={profile.first_name}
                maxLength={100}
                placeholder="Enter your first name"
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'first_name',
                    event.target.value
                  )
                }
              />
            </div>

            <div className="profile-field">
              <label htmlFor="profile-last-name">
                Last name
              </label>

              <input
                id="profile-last-name"
                autoComplete="family-name"
                value={profile.last_name}
                maxLength={100}
                placeholder="Enter your last name"
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'last_name',
                    event.target.value
                  )
                }
              />
            </div>

            <div className="profile-field">
              <label htmlFor="profile-country">
                Country of residence
              </label>

              <input
                id="profile-country"
                autoComplete="country-name"
                value={profile.country}
                maxLength={100}
                placeholder="e.g. Rwanda"
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'country',
                    event.target.value
                  )
                }
              />
            </div>

            <div className="profile-field">
              <label htmlFor="profile-nationality">
                Nationality (optional)
              </label>

              <input
                id="profile-nationality"
                value={profile.nationality}
                maxLength={100}
                placeholder="e.g. Rwandan"
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'nationality',
                    event.target.value
                  )
                }
              />

              <span className="profile-field-hint">
                Helps identify citizenship-based
                eligibility requirements.
              </span>
            </div>

            <div className="profile-field profile-full-width">
              <label htmlFor="profile-email">
                Account email
              </label>

              <input
                id="profile-email"
                type="email"
                value={profile.email}
                readOnly
                className="profile-readonly"
              />

              <span className="profile-field-hint">
                Account email cannot be changed
                from this page.
              </span>
            </div>
          </div>
        </ProfileSection>

        {/* ACADEMIC BACKGROUND */}

        <ProfileSection
          icon={GraduationCap}
          title="Academic & professional background"
          description="Help Opportune identify opportunities relevant to your qualifications."
        >
          <div className="profile-grid">

            <div className="profile-field">
              <label htmlFor="profile-education">
                Education level
              </label>

              <select
                id="profile-education"
                value={profile.education_level}
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'education_level',
                    event.target.value
                  )
                }
              >
                {EDUCATION_LEVELS.map(
                  (level) => (
                    <option
                      key={level.value}
                      value={level.value}
                    >
                      {level.label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-field">
                Field of study / industry
              </label>

              <input
                id="profile-field"
                value={profile.field_of_study}
                maxLength={150}
                placeholder="e.g. Computer Science"
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'field_of_study',
                    event.target.value
                  )
                }
              />
            </div>

            <div className="profile-full-width">
              <TagInput
                id="profile-skills"
                label="Skills"
                values={profile.skills}
                onChange={(values) =>
                  updateField('skills', values)
                }
                placeholder="e.g. Python, Design, Marketing"
                maxItems={20}
                maxLength={100}
                disabled={saving}
              />
            </div>

            <div className="profile-full-width">
              <TagInput
                id="profile-interests"
                label="Interests"
                values={profile.interests}
                onChange={(values) =>
                  updateField(
                    'interests',
                    values
                  )
                }
                placeholder="e.g. AI, Entrepreneurship"
                maxItems={20}
                maxLength={100}
                disabled={saving}
              />
            </div>

          </div>
        </ProfileSection>

        {/* OPPORTUNITY TYPES */}

        <ProfileSection
          icon={Target}
          title="Opportunity preferences"
          description="Choose the types of opportunities you are interested in."
        >
          <div
            className="profile-type-grid"
            role="group"
            aria-label="Preferred opportunity types"
          >
            {OPPORTUNITY_TYPES.map(
              ({
                value,
                label,
                icon: Icon,
              }) => {
                const selected =
                  profile.opportunity_types
                    .includes(value)

                return (
                  <button
                    key={value}
                    type="button"
                    className={`profile-type-card ${
                      selected
                        ? 'selected'
                        : ''
                    }`}
                    aria-pressed={selected}
                    onClick={() =>
                      toggleOpportunityType(
                        value
                      )
                    }
                    disabled={saving}
                  >
                    <Icon size={23} />

                    <span>{label}</span>

                    <span className="profile-type-check">
                      {selected && (
                        <Check size={13} />
                      )}
                    </span>
                  </button>
                )
              }
            )}
          </div>

          <p className="profile-field-hint">
            Select as many categories as you like.
            {' '}
            {profile.opportunity_types.length}
            {' selected.'}
          </p>

          <div className="profile-grid profile-preference-grid">
            <div className="profile-field">
              <label htmlFor="profile-work">
                Work arrangement
              </label>

              <select
                id="profile-work"
                value={profile.work_arrangement}
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'work_arrangement',
                    event.target.value
                  )
                }
              >
                {WORK_ARRANGEMENTS.map(
                  (option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-funding">
                Funding preference
              </label>

              <select
                id="profile-funding"
                value={profile.funding_preference}
                disabled={saving}
                onChange={(event) =>
                  updateField(
                    'funding_preference',
                    event.target.value
                  )
                }
              >
                {FUNDING_PREFERENCES.map(
                  (option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>
        </ProfileSection>

        {/* LOCATION PREFERENCES */}

        <ProfileSection
          icon={Globe}
          title="Preferred locations"
          description="Where would you like to find opportunities?"
        >
          <TagInput
            id="profile-locations"
            label="Countries or regions"
            values={profile.preferred_locations}
            onChange={(values) =>
              updateField(
                'preferred_locations',
                values
              )
            }
            placeholder="Enter a country or region"
            suggestions={SUGGESTED_LOCATIONS}
            maxItems={15}
            maxLength={100}
            disabled={saving}
          />
        </ProfileSection>

        {/* LANGUAGE PREFERENCES */}

        <ProfileSection
          icon={Languages}
          title="Language preferences"
          description="Choose languages you are comfortable using."
        >
          <TagInput
            id="profile-languages"
            label="Preferred languages"
            values={profile.preferred_languages}
            onChange={(values) =>
              updateField(
                'preferred_languages',
                values
              )
            }
            placeholder="Enter a language"
            suggestions={SUGGESTED_LANGUAGES}
            maxItems={10}
            maxLength={50}
            disabled={saving}
          />
        </ProfileSection>

        {/* PRIVACY INFORMATION */}

        <div className="profile-privacy">
          <ShieldCheck size={22} />

          <div>
            <strong>Your preferences are private</strong>

            <p>
              Your profile preferences help personalize
              opportunity discovery. Relevant preferences
              may be processed by our AI service. Your
              name and account email are not needed
              for opportunity searches.
            </p>
          </div>
        </div>

        {/* SAVE SUCCESS */}

        {notice && (
          <div
            className="profile-notice success"
            role="status"
          >
            <Check size={20} />

            <span>{notice}</span>

            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setNotice('')}
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SAVE ERROR */}

        {error && (
          <div
            className="profile-notice error"
            role="alert"
          >
            <AlertCircle size={20} />

            <span>{error}</span>

            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setError('')}
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* FORM ACTIONS */}

        <div className="profile-actions">
          <div className="profile-save-status">
            {hasChanges ? (
              <>
                <span className="profile-unsaved-dot" />
                Unsaved changes
              </>
            ) : (
              <>
                <Check size={16} />
                No unsaved changes
              </>
            )}
          </div>

          <div className="profile-action-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={resetChanges}
              disabled={saving || !hasChanges}
            >
              Discard changes
            </button>

            <button
              type="submit"
              className="primary-button profile-save-button"
              disabled={
                saving ||
                !hasChanges
              }
            >
              {saving ? (
                <LoaderCircle
                  size={18}
                  className="profile-spinner"
                />
              ) : (
                <Save size={18} />
              )}

              {saving
                ? 'Saving profile...'
                : 'Save profile'}
            </button>
          </div>
        </div>

      </form>
    </div>
  )
}
