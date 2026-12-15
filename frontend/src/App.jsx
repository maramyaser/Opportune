
import { useCallback, useEffect, useMemo, useState } from 'react'
import NotFound from './components/404'
import LandingPage from './components/LandingPage'
import { PrivacyPolicy, CookiePolicy } from './components/LegalPages'
import ProfilePage from './components/profile/ProfilePage'

import {
  Bookmark,
  GraduationCap,
  Sparkles,
  Target,
  BriefcaseBusiness,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'

import {
  createOpportunity,
  deleteOpportunity,
  extractOpportunity,
  getOpportunities,
  updateOpportunity,
  logout,
  restoreSession,
} from './services/api'

import './App.css'
import Auth from './Auth'
import HelpSupport from './components/HelpSupport'
import Sidebar from './components/layout/Sidebar'
import Topbar from './components/layout/Topbar'
import OpportunityModals from './components/modals/OpportunityModals'
import DashboardOverview from './components/dashboard/DashboardOverview'
import OpportunityCollection from './components/opportunities/OpportunityCollection'
import SiteFooter from './components/SiteFooter'
import NotesPage from './components/NotesPage'

// ========================================
// OPPORTUNITY UTILITIES
// ========================================

const getType = (item) =>
  item.opportunity_type || item.type || 'Other'

const getDateDays = (date) => {
  if (!date) return null

  const parsed = new Date(
    `${String(date).slice(0, 10)}T00:00:00`
  )

  if (Number.isNaN(parsed.getTime())) return null

  const today = new Date()

  today.setHours(0, 0, 0, 0)

  return Math.ceil(
    (parsed.getTime() - today.getTime()) / 86400000
  )
}

const formatDeadline = (date) => {
  if (!date) return 'No deadline set'

  const parsed = new Date(
    `${String(date).slice(0, 10)}T12:00:00`
  )

  if (Number.isNaN(parsed.getTime())) {
    return String(date)
  }

  return parsed.toLocaleDateString('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.detail ||
  error?.response?.data?.message ||
  error?.message ||
  fallback

// ========================================
// IMAGE EXTRACTION CONFIGURATION
// ========================================

const MAX_IMAGE_SIZE = 5 * 1024 * 1024

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

// ========================================
// MAIN APPLICATION
// ========================================

function App() {
  const currentPath = window.location.pathname

  const isLandingPage =
    currentPath === '/' ||
    currentPath === '/index.html'

  const isLegalPage =
    currentPath === '/privacy' ||
    currentPath === '/cookies'

  const isHelpPage = currentPath === '/help'

  const isKnownPath =
    isLandingPage ||
    isLegalPage ||
    isHelpPage ||
    currentPath === '/login' ||
    currentPath === '/dashboard'

  // ========================================
  // APPLICATION STATE
  // ========================================

  const [opportunities, setOpportunities] = useState([])
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [activeNav, setActiveNav] = useState('Dashboard')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [authRequired, setAuthRequired] = useState(true)
  const [checkingSession, setCheckingSession] = useState(true)

  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia('(min-width: 769px)').matches
  )

  const [showNotifications, setShowNotifications] =
    useState(false)

  // ========================================
  // EXTRACTION STATE
  // ========================================

  const [showAddModal, setShowAddModal] = useState(false)

  const [sourceUrl, setSourceUrl] = useState('')
  const [pastedText, setPastedText] = useState('')

  // Image extraction.
  const [inputType, setInputType] = useState('url')
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')

  const [draft, setDraft] = useState(null)
  const [extracting, setExtracting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [extractError, setExtractError] = useState('')

  const [editingOpportunityId, setEditingOpportunityId] =
    useState(null)

  const [deletingId, setDeletingId] = useState(null)

  const [selectedOpportunity, setSelectedOpportunity] =
    useState(null)

  // ========================================
  // IMAGE PREVIEW LIFECYCLE
  // ========================================

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview('')
      return
    }

    const previewUrl =
      URL.createObjectURL(selectedImage)

    setImagePreview(previewUrl)

    return () => {
      URL.revokeObjectURL(previewUrl)
    }
  }, [selectedImage])

  // ========================================
  // LOAD OPPORTUNITIES
  // ========================================

  const loadOpportunities = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await getOpportunities()

      const results = Array.isArray(data)
        ? data
        : data?.results || []

      setOpportunities(results)
      setAuthRequired(false)

    } catch (err) {
      if (err?.response?.status === 401) {
        setAuthRequired(true)
      } else {
        setError(
          getErrorMessage(
            err,
            'Could not load your opportunities. Check that the Django backend is running.'
          )
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (
      !authRequired &&
      currentPath === '/dashboard'
    ) {
      loadOpportunities()
    }
  }, [
    authRequired,
    loadOpportunities,
    currentPath,
  ])

  // ========================================
  // AUTHENTICATION AND SESSION
  // ========================================

  useEffect(() => {
    if (
      currentPath === '/login' &&
      !checkingSession &&
      !authRequired
    ) {
      window.location.replace('/dashboard')
    }
  }, [
    currentPath,
    checkingSession,
    authRequired,
  ])

  useEffect(() => {
    const handleSessionExpired = () => {
      setAuthRequired(true)
      setOpportunities([])

      // Clear temporary extraction data.
      setSelectedImage(null)
      setSourceUrl('')
      setPastedText('')
      setDraft(null)
      setShowAddModal(false)
      setSelectedOpportunity(null)
      setEditingOpportunityId(null)
      setInputType('url')
      setExtractError('')
    }

    window.addEventListener(
      'opportune:session-expired',
      handleSessionExpired
    )

    return () => {
      window.removeEventListener(
        'opportune:session-expired',
        handleSessionExpired
      )
    }
  }, [])

  useEffect(() => {
    if (
      isLandingPage ||
      isLegalPage ||
      isHelpPage ||
      currentPath === '/login' ||
      !isKnownPath
    ) {
      setCheckingSession(false)
      return
    }

    let mounted = true

    async function checkExistingSession() {
      try {
        const authenticated = await restoreSession()

        if (mounted) {
          setAuthRequired(!authenticated)
        }

      } catch (error) {
        console.error(
          'Could not restore Opportune session:',
          error
        )

        if (mounted) {
          setAuthRequired(true)
        }

      } finally {
        if (mounted) {
          setCheckingSession(false)
        }
      }
    }

    checkExistingSession()

    return () => {
      mounted = false
    }
  }, [])

  // ========================================
  // RESPONSIVE SIDEBAR
  // ========================================

  useEffect(() => {
    const media = window.matchMedia(
      '(min-width: 769px)'
    )

    const handleScreenChange = (event) => {
      setSidebarOpen(event.matches)
    }

    media.addEventListener(
      'change',
      handleScreenChange
    )

    return () => {
      media.removeEventListener(
        'change',
        handleScreenChange
      )
    }
  }, [])

  // ========================================
  // FILTER OPPORTUNITIES
  // ========================================

  const visibleOpportunities = useMemo(() => {
    return opportunities.filter((item) => {
      const type = getType(item)

      const matchesQuery =
        `${item.title || ''} ${item.organization || ''} ${type}`
          .toLowerCase()
          .includes(query.toLowerCase())

      const matchesFilter =
        activeFilter === 'All' ||
        type.toLowerCase() ===
          activeFilter.toLowerCase()

      const matchesNav =
        activeNav !== 'Favorites' ||
        item.is_favorite === true

      const matchesDeadlines =
        activeNav !== 'Deadlines' ||
        (
          getDateDays(item.deadline) !== null &&
          getDateDays(item.deadline) >= 0
        )

      return (
        matchesQuery &&
        matchesFilter &&
        matchesNav &&
        matchesDeadlines
      )
    })
  }, [
    opportunities,
    query,
    activeFilter,
    activeNav,
  ])

  // ========================================
  // NAVIGATION
  // ========================================

  const handleNav = (name) => {
    setActiveNav(name)

    if (
      window.matchMedia('(max-width: 768px)').matches
    ) {
      setSidebarOpen(false)
    }

    if (name === 'Add opportunity') {
      openAddModal()
    }

    if (name === 'My opportunities') {
      setActiveFilter('All')
      setQuery('')
    }

    if (
      name === 'Deadlines' ||
      name === 'Favorites'
    ) {
      setActiveFilter('All')
    }

    if (name === 'Dashboard') {
      setActiveFilter('All')
      setQuery('')
    }
  }

  // ========================================
  // IMAGE EXTRACTION HANDLERS
  // ========================================

  const handleInputTypeChange = (type) => {
    if (extracting || saving) return

    if (!['url', 'text', 'image'].includes(type)) {
      return
    }

    if (type === inputType) return

    setInputType(type)
    setSourceUrl('')
    setPastedText('')
    setSelectedImage(null)
    setExtractError('')
  }

  const handleImageSelect = (file) => {
    if (extracting || saving) return

    setExtractError('')

    if (!file) return

    // Clear the previous file before validating
    // a newly selected image.
    setSelectedImage(null)

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setExtractError(
        'Please select a JPEG, PNG or WEBP image.'
      )
      return
    }

    if (file.size === 0) {
      setExtractError(
        'The selected image is empty.'
      )
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setExtractError(
        'The image must not exceed 5 MB.'
      )
      return
    }

    setSourceUrl('')
    setPastedText('')
    setInputType('image')
    setSelectedImage(file)
  }

  const handleRemoveImage = () => {
    if (extracting || saving) return

    setSelectedImage(null)
    setExtractError('')
  }

  // ========================================
  // OPEN ADD OPPORTUNITY MODAL
  // ========================================

  const openAddModal = () => {
    setEditingOpportunityId(null)

    setInputType('url')
    setSourceUrl('')
    setPastedText('')
    setSelectedImage(null)

    setDraft(null)
    setExtractError('')
    setSelectedOpportunity(null)
    setShowAddModal(true)
  }

  // ========================================
  // OPEN EDIT OPPORTUNITY MODAL
  // ========================================

  const openEditModal = (item) => {
    if (!item || item.id == null) {
      console.error(
        'Cannot edit opportunity: missing opportunity or ID.',
        item
      )

      setError(
        'Could not open this opportunity for editing.'
      )

      return
    }

    setEditingOpportunityId(item.id)

    setInputType('url')
    setSourceUrl('')
    setPastedText('')
    setSelectedImage(null)

    setExtractError('')

    setDraft({
      ...item,

      title: item.title || '',

      organization: item.organization || '',

      opportunity_type: (
        item.opportunity_type ||
        item.type ||
        'other'
      ).toLowerCase(),

      source_url: item.source_url || '',

      application_url:
        item.application_url || '',

      description: item.description || '',

      eligibility: item.eligibility || '',

      location: item.location || '',

      benefits: item.benefits || '',

      required_documents:
        Array.isArray(item.required_documents)
          ? item.required_documents
          : [],

      deadline: item.deadline
        ? String(item.deadline).slice(0, 10)
        : '',

      status: item.status || 'saved',

      notes: item.notes || '',
    })

    setSelectedOpportunity(null)
    setShowAddModal(true)
  }

  // ========================================
  // CLOSE OPPORTUNITY FORM
  // ========================================

  const closeOpportunityForm = () => {
    if (saving || extracting) return

    setShowAddModal(false)
    setDraft(null)
    setEditingOpportunityId(null)

    setInputType('url')
    setSourceUrl('')
    setPastedText('')
    setSelectedImage(null)

    setExtractError('')
  }

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = () => {
    logout()

    setOpportunities([])
    setAuthRequired(true)
    setActiveNav('Dashboard')

    setSelectedImage(null)
    setSourceUrl('')
    setPastedText('')
    setDraft(null)
    setShowAddModal(false)
    setSelectedOpportunity(null)
    setEditingOpportunityId(null)
    setInputType('url')
    setExtractError('')
  }

  // ========================================
  // AI OPPORTUNITY EXTRACTION
  // ========================================

  const handleExtract = async (event) => {
    event.preventDefault()

    if (extracting || saving) return

    setExtractError('')

    let payload

    // ----------------------------------------
    // URL EXTRACTION
    // ----------------------------------------

    if (inputType === 'url') {
      if (!sourceUrl.trim()) {
        setExtractError(
          'Paste an opportunity link first.'
        )
        return
      }

      payload = {
        url: sourceUrl.trim(),
      }
    }

    // ----------------------------------------
    // TEXT EXTRACTION
    // ----------------------------------------

    else if (inputType === 'text') {
      if (!pastedText.trim()) {
        setExtractError(
          'Paste the opportunity text first.'
        )
        return
      }

      payload = {
        text: pastedText.trim(),
      }
    }

    // ----------------------------------------
    // IMAGE EXTRACTION
    // ----------------------------------------

    else if (inputType === 'image') {
      if (!selectedImage) {
        setExtractError(
          'Upload an opportunity image first.'
        )
        return
      }

      payload = {
        image: selectedImage,
      }
    }

    else {
      setExtractError(
        'Select an extraction method.'
      )
      return
    }

    // ----------------------------------------
    // SEND REQUEST TO DJANGO
    // ----------------------------------------

    setExtracting(true)

    try {
      const result = await extractOpportunity(payload)

      const details =
        result?.opportunity ||
        result?.data ||
        result

      const fallbackUrl =
        inputType === 'url'
          ? sourceUrl.trim()
          : ''

      // ----------------------------------------
      // POPULATE OPPORTUNITY REVIEW FORM
      // ----------------------------------------

      setDraft({
        ...details,

        title: details?.title || '',

        organization:
          details?.organization || '',

        opportunity_type:
          details?.opportunity_type ||
          details?.type ||
          'other',

        source_url:
          details?.source_url ||
          fallbackUrl,

        application_url:
          details?.application_url ||
          fallbackUrl,

        description:
          details?.description || '',

        eligibility:
          details?.eligibility || '',

        location:
          details?.location || '',

        benefits:
          details?.benefits || '',

        required_documents:
          Array.isArray(details?.required_documents)
            ? details.required_documents
            : [],

        deadline: details?.deadline
          ? String(details.deadline).slice(0, 10)
          : '',

        notes: details?.notes || '',

        warnings:
          Array.isArray(details?.warnings)
            ? details.warnings
            : [],
      })

    } catch (err) {
      if (err?.response?.status === 401) {
        setAuthRequired(true)
      }

      setExtractError(
        getErrorMessage(
          err,
          'Could not extract the details. Please try another source.'
        )
      )

    } finally {
      setExtracting(false)
    }
  }

  // ========================================
  // SAVE OPPORTUNITY
  // ========================================

  const handleSave = async (event) => {
    event.preventDefault()

    if (!draft?.title?.trim()) {
      setExtractError(
        'Please add an opportunity title before saving.'
      )
      return
    }

    setSaving(true)
    setExtractError('')

    try {
      const fallbackUrl =
        inputType === 'url'
          ? sourceUrl.trim()
          : ''

      const payload = {
        title: draft.title.trim(),

        organization: draft.organization || '',

        opportunity_type: (
          draft.opportunity_type || 'other'
        ).toLowerCase(),

        source_url:
          draft.source_url || fallbackUrl,

        application_url:
          draft.application_url || fallbackUrl,

        description: draft.description || '',

        eligibility: draft.eligibility || '',

        location: draft.location || '',

        benefits: draft.benefits || '',

        required_documents:
          Array.isArray(draft.required_documents)
            ? draft.required_documents
            : [],

        deadline: draft.deadline || null,

        notes: draft.notes || '',

        status: (
          draft.status || 'saved'
        )
          .toLowerCase()
          .replace(/\s+/g, '_'),
      }

      if (editingOpportunityId !== null) {
        const updated = await updateOpportunity(
          editingOpportunityId,
          payload
        )

        setOpportunities((current) =>
          current.map((item) =>
            item.id === editingOpportunityId
              ? { ...item, ...updated }
              : item
          )
        )

        setSelectedOpportunity(updated)

        setNotice(
          'Opportunity updated successfully!'
        )

      } else {
        await createOpportunity(payload)

        setNotice(
          'Opportunity saved to your collection!'
        )
      }

      // Clear temporary extraction state.
      setShowAddModal(false)
      setDraft(null)
      setEditingOpportunityId(null)

      setSelectedImage(null)
      setSourceUrl('')
      setPastedText('')
      setInputType('url')

      setActiveNav('Dashboard')

      await loadOpportunities()

    } catch (err) {
      console.error('Save opportunity failed:', {
        status: err?.response?.status,
        data: err?.response?.data,
        message: err?.message,
      })

      if (err?.response?.status === 401) {
        setAuthRequired(true)
      }

      setExtractError(
        getErrorMessage(
          err,
          'Could not save this opportunity. Please try again.'
        )
      )

    } finally {
      setSaving(false)
    }
  }

  // ========================================
  // DELETE OPPORTUNITY
  // ========================================

  const handleDelete = async (item) => {
    setDeletingId(item.id)
    setError('')

    try {
      await deleteOpportunity(item.id)

      setOpportunities((current) =>
        current.filter(
          (opportunity) =>
            opportunity.id !== item.id
        )
      )

      if (selectedOpportunity?.id === item.id) {
        setSelectedOpportunity(null)
      }

      setNotice('Opportunity deleted.')

    } catch (err) {
      if (err?.response?.status === 401) {
        setAuthRequired(true)
      } else {
        setError(
          getErrorMessage(
            err,
            'Could not delete this opportunity.'
          )
        )
      }

    } finally {
      setDeletingId(null)
    }
  }

  // ========================================
  // OPPORTUNITY STATUS
  // ========================================

  const STATUS_OPTIONS = [
    { value: 'saved', label: 'Saved' },
    {
      value: 'planning',
      label: 'Planning to Apply',
    },
    {
      value: 'in_progress',
      label: 'In Progress',
    },
    { value: 'submitted', label: 'Submitted' },
    { value: 'accepted', label: 'Accepted' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'expired', label: 'Expired' },
  ]

  const formatStatus = (status) => {
    const option = STATUS_OPTIONS.find(
      (item) => item.value === status
    )

    return option?.label || 'Saved'
  }

  const handleStatusChange = async (
    item,
    newStatus
  ) => {
    if (newStatus === item.status) return

    const previousStatus =
      item.status || 'saved'

    // Optimistic UI update.
    setOpportunities((current) =>
      current.map((opportunity) =>
        opportunity.id === item.id
          ? {
              ...opportunity,
              status: newStatus,
            }
          : opportunity
      )
    )

    if (selectedOpportunity?.id === item.id) {
      setSelectedOpportunity((current) =>
        current
          ? {
              ...current,
              status: newStatus,
            }
          : current
      )
    }

    setError('')
    setNotice('')

    try {
      const updated = await updateOpportunity(
        item.id,
        {
          status: newStatus,
        }
      )

      setOpportunities((current) =>
        current.map((opportunity) =>
          opportunity.id === item.id
            ? {
                ...opportunity,
                ...updated,
              }
            : opportunity
        )
      )

      if (selectedOpportunity?.id === item.id) {
        setSelectedOpportunity((current) =>
          current
            ? { ...current, ...updated }
            : current
        )
      }

      setNotice(
        `Status updated to ${formatStatus(updated.status)}.`
      )

    } catch (err) {
      // Restore the old status.
      setOpportunities((current) =>
        current.map((opportunity) =>
          opportunity.id === item.id
            ? {
                ...opportunity,
                status: previousStatus,
              }
            : opportunity
        )
      )

      if (selectedOpportunity?.id === item.id) {
        setSelectedOpportunity((current) =>
          current
            ? {
                ...current,
                status: previousStatus,
              }
            : current
        )
      }

      if (err?.response?.status === 401) {
        setAuthRequired(true)
      } else {
        setError(
          getErrorMessage(
            err,
            'Could not update the opportunity status. Please try again.'
          )
        )
      }
    }
  }

  // ========================================
  // FAVORITES
  // ========================================

  const toggleFavorite = async (item) => {
    const nextFavorite = !item.is_favorite

    try {
      const updated = await updateOpportunity(
        item.id,
        {
          is_favorite: nextFavorite,
        }
      )

      setOpportunities((current) =>
        current.map((opportunity) =>
          opportunity.id === item.id
            ? {
                ...opportunity,
                ...updated,
              }
            : opportunity
        )
      )

      if (selectedOpportunity?.id === item.id) {
        setSelectedOpportunity((current) =>
          current
            ? { ...current, ...updated }
            : current
        )
      }

      setNotice(
        nextFavorite
          ? 'Added to favorites!'
          : 'Removed from favorites.'
      )

      setError('')

    } catch (err) {
      console.error(
        'Failed to update favorite:',
        err
      )

      setError(
        err.response?.data?.detail ||
        'Could not update favorite. Please try again.'
      )
    }
  }

  // ========================================
  // DEADLINE NOTIFICATIONS
  // ========================================

  const daysUntil = getDateDays

  const upcomingNotifications = useMemo(() => {
    return opportunities
      .map((item) => ({
        ...item,
        daysLeft: getDateDays(item.deadline),
      }))
      .filter(
        (item) =>
          item.daysLeft !== null &&
          item.daysLeft >= 0 &&
          item.daysLeft <= 7
      )
      .sort(
        (a, b) => a.daysLeft - b.daysLeft
      )
  }, [opportunities])

  // ========================================
  // PUBLIC LANDING PAGE
  // ========================================

  if (isLandingPage) {
    return (
      <LandingPage
        onSignIn={() =>
          window.location.assign('/login')
        }
        onGetStarted={() =>
          window.location.assign('/login')
        }
      />
    )
  }

  // ========================================
  // LEGAL PAGES
  // ========================================

  if (currentPath === '/privacy') {
    return <PrivacyPolicy />
  }

  if (currentPath === '/cookies') {
    return <CookiePolicy />
  }

  // ========================================
  // PUBLIC HELP PAGE
  // ========================================

  if (isHelpPage) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          background: '#fffdf8',
        }}
      >
        <header
          style={{
            padding: '20px 24px',
          }}
        >
          <a
            href="/"
            style={{
              color: '#359fa0',
              fontWeight: 800,
              textDecoration: 'none',
            }}
          >
            ← Back to Opportune
          </a>
        </header>

        <main
          style={{
            flex: 1,
            width: '100%',
          }}
        >
          <HelpSupport />
        </main>

        <SiteFooter />
      </div>
    )
  }

  // ========================================
  // NOT FOUND
  // ========================================

  if (!isKnownPath) {
    return <NotFound />
  }

  // ========================================
  // SESSION LOADING
  // ========================================

  if (checkingSession) {
    return (
      <div className="session-loading">
        <span>✦</span>
        <p>Opening your Opportune space...</p>
      </div>
    )
  }

  // ========================================
  // AUTHENTICATION REQUIRED
  // ========================================

  if (authRequired) {
    return (
      <Auth
        onAuthenticated={() => {
          setAuthRequired(false)

          window.location.assign(
            '/dashboard'
          )
        }}
      />
    )
  }

  if (currentPath === '/login') {
    return (
      <div className="session-loading">
        <span>✦</span>
        <p>Opening your dashboard...</p>
      </div>
    )
  }

  // ========================================
  // DASHBOARD STATISTICS
  // ========================================

  const totalClosingSoon =
    opportunities.filter((item) => {
      const days = daysUntil(item.deadline)

      return (
        days !== null &&
        days >= 0 &&
        days <= 14
      )
    }).length

  const inProgressCount =
    opportunities.filter(
      (item) => item.status === 'in_progress'
    ).length

  // ========================================
  // MAIN DASHBOARD
  // ========================================

  return (
    <div
      className={`app-shell ${
        sidebarOpen
          ? 'sidebar-open'
          : 'sidebar-closed'
      }`}
    >
      <Sidebar
        activeNav={activeNav}
        handleNav={handleNav}
        totalClosingSoon={totalClosingSoon}
        openAddModal={openAddModal}
        handleLogout={handleLogout}
      />

      {/* Always-visible sidebar toggle */}

      <button
        type="button"
        className="sidebar-edge-toggle"
        onClick={() =>
          setSidebarOpen(
            (previous) => !previous
          )
        }
        aria-label={
          sidebarOpen
            ? 'Close sidebar'
            : 'Open sidebar'
        }
        aria-expanded={sidebarOpen}
        title={
          sidebarOpen
            ? 'Close sidebar'
            : 'Open sidebar'
        }
      >
        {sidebarOpen ? (
          <PanelLeftClose size={20} />
        ) : (
          <PanelLeftOpen size={20} />
        )}
      </button>

      <main
        className="main-content"
        id="home"
      >
        <Topbar
          activeNav={activeNav}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          upcomingNotifications={
            upcomingNotifications
          }
          showNotifications={showNotifications}
          setShowNotifications={
            setShowNotifications
          }
          setSelectedOpportunity={
            setSelectedOpportunity
          }
        />

        {activeNav === 'Help & tips' ? (
  <HelpSupport />
) : activeNav === 'My Notes' ? (
  <NotesPage />
) : activeNav === 'My Profile' ? (
  <ProfilePage />
) : (
  <div className="dashboard-content">
            <div className="dashboard-content">
              <DashboardOverview
                notice={notice}
                setNotice={setNotice}
                error={error}
                loadOpportunities={
                  loadOpportunities
                }
                opportunities={opportunities}
                totalClosingSoon={
                  totalClosingSoon
                }
                inProgressCount={
                  inProgressCount
                }
                openAddModal={openAddModal}
              />

              <OpportunityCollection
                activeNav={activeNav}
                handleNav={handleNav}
                query={query}
                setQuery={setQuery}
                activeFilter={activeFilter}
                setActiveFilter={
                  setActiveFilter
                }
                loading={loading}
                opportunities={opportunities}
                visibleOpportunities={
                  visibleOpportunities
                }
                error={error}
                getType={getType}
                formatDeadline={
                  formatDeadline
                }
                daysUntil={daysUntil}
                STATUS_OPTIONS={
                  STATUS_OPTIONS
                }
                handleStatusChange={
                  handleStatusChange
                }
                toggleFavorite={
                  toggleFavorite
                }
                setSelectedOpportunity={
                  setSelectedOpportunity
                }
                deletingId={deletingId}
                handleDelete={handleDelete}
                openAddModal={openAddModal}
                setActiveNav={setActiveNav}
              />
            </div>
          </div>
        )}

        <SiteFooter />
      </main>

      {/* =====================================
          OPPORTUNITY MODALS
      ===================================== */}

      <OpportunityModals
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}

        /* Extraction method */
        inputType={inputType}
        handleInputTypeChange={
          handleInputTypeChange
        }

        /* Image extraction */
        selectedImage={selectedImage}
        imagePreview={imagePreview}
        handleImageSelect={handleImageSelect}
        handleRemoveImage={handleRemoveImage}

        /* Existing URL and text inputs */
        sourceUrl={sourceUrl}
        setSourceUrl={setSourceUrl}
        pastedText={pastedText}
        setPastedText={setPastedText}

        /* Opportunity review */
        draft={draft}
        setDraft={setDraft}
        extracting={extracting}
        saving={saving}
        extractError={extractError}
        setExtractError={setExtractError}
        editingOpportunityId={
          editingOpportunityId
        }

        /* Actions */
        handleExtract={handleExtract}
        handleSave={handleSave}
        closeOpportunityForm={
          closeOpportunityForm
        }

        /* Selected opportunity */
        selectedOpportunity={
          selectedOpportunity
        }
        setSelectedOpportunity={
          setSelectedOpportunity
        }
        openEditModal={openEditModal}
        STATUS_OPTIONS={STATUS_OPTIONS}
        getType={getType}
        formatDeadline={formatDeadline}
      />
    </div>
  )
}

export default App
