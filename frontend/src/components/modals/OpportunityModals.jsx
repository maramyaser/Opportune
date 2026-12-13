
import { useRef, useState } from 'react'

import {
  Bookmark,
  Check,
  ExternalLink,
  LoaderCircle,
  Pencil,
  Sparkles,
  X,
  Link,
  FileText,
  Image as ImageIcon,
  UploadCloud,
  AlertTriangle,
  Info,
  Trash2,
} from 'lucide-react'

// ========================================
// MODAL STYLES
// ========================================

const modalBackdropStyle = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  background: 'rgba(26, 65, 65, 0.48)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '20px',
  overflowY: 'auto',
}

const modalStyle = {
  width: 'min(620px, 100%)',
  maxHeight: '90vh',
  overflowY: 'auto',
  background: '#fffdf7',
  border: '2px solid #245d5d',
  borderRadius: '24px',
  boxShadow: '8px 8px 0 #245d5d',
  padding: '26px',
  color: '#245d5d',
}

const fieldStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: '7px',
  marginBottom: '16px',
  padding: '12px 14px',
  border: '1.5px solid #b6d9d5',
  borderRadius: '12px',
  background: '#fff',
  color: '#245d5d',
  font: 'inherit',
}

// ========================================
// EXTRACTION METHODS
// ========================================

const EXTRACTION_METHODS = [
  {
    value: 'url',
    label: 'Paste link',
    icon: Link,
  },
  {
    value: 'text',
    label: 'Paste text',
    icon: FileText,
  },
  {
    value: 'image',
    label: 'Upload image',
    icon: ImageIcon,
  },
]

const OPPORTUNITY_TYPES = [
  'Internship',
  'Scholarship',
  'Job',
  'Grant',
  'Fellowship',
  'Competition',
  'Volunteering',
  'Other',
]

// ========================================
// FILE SIZE FORMATTER
// ========================================

function formatFileSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(
    bytes / (1024 * 1024)
  ).toFixed(2)} MB`
}

// ========================================
// OPPORTUNITY MODALS
// ========================================

export default function OpportunityModals({
  showAddModal,

  // Extraction method.
  inputType,
  handleInputTypeChange,

  // Image extraction.
  selectedImage,
  imagePreview,
  handleImageSelect,
  handleRemoveImage,

  // URL and text extraction.
  sourceUrl,
  setSourceUrl,
  pastedText,
  setPastedText,

  // Opportunity review state.
  draft,
  setDraft,
  extracting,
  saving,
  extractError,
  setExtractError,
  editingOpportunityId,

  // Actions.
  handleExtract,
  handleSave,
  closeOpportunityForm,

  // Selected opportunity.
  selectedOpportunity,
  setSelectedOpportunity,
  openEditModal,
  STATUS_OPTIONS,
  getType,
  formatDeadline,
}) {
  const fileInputRef = useRef(null)
  const dragDepth = useRef(0)

  const [isDragging, setIsDragging] =
    useState(false)

  const busy = extracting || saving

  // ========================================
  // IMAGE INPUT HANDLERS
  // ========================================

  const openFilePicker = () => {
    if (busy) return

    fileInputRef.current?.click()
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    if (file) {
      handleImageSelect(file)
    }

    // Allow selecting the same image again.
    event.target.value = ''
  }

  const removeSelectedImage = () => {
    if (busy) return

    handleRemoveImage()

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const changeExtractionMethod = (type) => {
    if (busy) return

    dragDepth.current = 0
    setIsDragging(false)

    handleInputTypeChange(type)
  }

  // ========================================
  // DRAG AND DROP
  // ========================================

  const handleDragEnter = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (busy) return

    dragDepth.current += 1
    setIsDragging(true)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()

    event.dataTransfer.dropEffect =
      busy ? 'none' : 'copy'
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()

    dragDepth.current = Math.max(
      0,
      dragDepth.current - 1
    )

    if (dragDepth.current === 0) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()

    dragDepth.current = 0
    setIsDragging(false)

    if (busy) return

    const files = event.dataTransfer.files

    if (!files?.length) return

    if (files.length > 1) {
      setExtractError(
        'Please upload only one image at a time.'
      )
      return
    }

    handleImageSelect(files[0])
  }

  // ========================================
  // EXTRACTION BUTTON STATE
  // ========================================

  const hasValidInput =
    (
      inputType === 'url' &&
      Boolean(sourceUrl.trim())
    ) ||
    (
      inputType === 'text' &&
      Boolean(pastedText.trim())
    ) ||
    (
      inputType === 'image' &&
      Boolean(selectedImage)
    )

  const warnings = Array.isArray(draft?.warnings)
    ? draft.warnings.filter(
        (warning) =>
          typeof warning === 'string' &&
          warning.trim()
      )
    : []

  // ========================================
  // RENDER
  // ========================================

  return (
    <>
      {/* =====================================
          ADD / EDIT OPPORTUNITY MODAL
      ===================================== */}

      {showAddModal && (
        <div
          style={modalBackdropStyle}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
            ) {
              closeOpportunityForm()
            }
          }}
        >
          <section
            style={modalStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-modal-title"
            onMouseDown={(event) =>
              event.stopPropagation()
            }
          >
            {/* MODAL HEADER */}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 16,
                alignItems: 'flex-start',
              }}
            >
              <div>
                <div className="eyebrow">
                  <Sparkles size={15} />
                  YOUR OPPORTUNITY ASSISTANT
                </div>

                <h2
                  id="add-modal-title"
                  style={{
                    margin: '10px 0 6px',
                  }}
                >
                  {editingOpportunityId !== null
                    ? 'Edit opportunity'
                    : draft
                      ? 'Review the details'
                      : 'Track an opportunity'}
                </h2>

                <p style={{ marginTop: 0 }}>
                  {editingOpportunityId !== null
                    ? 'Update the details for this opportunity.'
                    : draft
                      ? 'Review the extracted information before saving your opportunity.'
                      : 'Upload an image, paste a link or enter text. AI will help identify the important details.'}
                </p>
              </div>

              <button
                type="button"
                className="icon-button"
                aria-label="Close"
                onClick={closeOpportunityForm}
                disabled={busy}
              >
                <X size={19} />
              </button>
            </div>

            {/* =====================================
                EXTRACTION FORM
            ===================================== */}

            {!draft ? (
              <form onSubmit={handleExtract}>

                {/* EXTRACTION METHOD SELECTOR */}

                <div
                  className="extraction-methods"
                  role="group"
                  aria-label="Extraction method"
                >
                  {EXTRACTION_METHODS.map(
                    ({
                      value,
                      label,
                      icon: Icon,
                    }) => (
                      <button
                        key={value}
                        type="button"
                        className={`extraction-method ${
                          inputType === value
                            ? 'active'
                            : ''
                        }`}
                        aria-pressed={
                          inputType === value
                        }
                        onClick={() =>
                          changeExtractionMethod(
                            value
                          )
                        }
                        disabled={busy}
                      >
                        <Icon size={21} />
                        <span>{label}</span>
                      </button>
                    )
                  )}
                </div>

                {/* =====================================
                    URL EXTRACTION
                ===================================== */}

                {inputType === 'url' && (
                  <div className="extraction-input">
                    <label htmlFor="opportunity-url">
                      Opportunity URL
                    </label>

                    <input
                      id="opportunity-url"
                      style={fieldStyle}
                      type="url"
                      placeholder="https://example.com/opportunity"
                      value={sourceUrl}
                      onChange={(event) =>
                        setSourceUrl(
                          event.target.value
                        )
                      }
                      disabled={busy}
                      required
                    />

                    <p className="extraction-hint">
                      <Info size={15} />
                      Social media links may not
                      support automated extraction.
                      Try uploading a screenshot
                      instead.
                    </p>
                  </div>
                )}

                {/* =====================================
                    TEXT EXTRACTION
                ===================================== */}

                {inputType === 'text' && (
                  <div className="extraction-input">
                    <label htmlFor="opportunity-text">
                      Opportunity text
                    </label>

                    <textarea
                      id="opportunity-text"
                      style={{
                        ...fieldStyle,
                        resize: 'vertical',
                      }}
                      rows={7}
                      maxLength={20000}
                      placeholder="Paste the opportunity description here..."
                      value={pastedText}
                      onChange={(event) =>
                        setPastedText(
                          event.target.value
                        )
                      }
                      disabled={busy}
                      required
                    />

                    <div className="extraction-character-count">
                      {pastedText.length.toLocaleString()}
                      {' / 20,000 characters'}
                    </div>
                  </div>
                )}

                {/* =====================================
                    IMAGE EXTRACTION
                ===================================== */}

                {inputType === 'image' && (
                  <div className="extraction-input">

                    <label htmlFor="opportunity-image">
                      Opportunity image
                    </label>

                    {/* Hidden native file picker */}

                    <input
                      ref={fileInputRef}
                      id="opportunity-image"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      disabled={busy}
                      hidden
                    />

                    {/* EMPTY UPLOAD AREA */}

                    {!selectedImage ? (
                      <div
                        className={`image-upload-zone ${
                          isDragging
                            ? 'dragging'
                            : ''
                        } ${
                          busy
                            ? 'disabled'
                            : ''
                        }`}
                        onDragEnter={handleDragEnter}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                      >
                        <div className="image-upload-icon">
                          <UploadCloud size={36} />
                        </div>

                        <h3>
                          {isDragging
                            ? 'Drop your image here'
                            : 'Drag and drop your image here'}
                        </h3>

                        <p>
                          Upload a screenshot, poster
                          or opportunity advertisement.
                        </p>

                        <button
                          type="button"
                          className="secondary-button"
                          onClick={openFilePicker}
                          disabled={busy}
                        >
                          <ImageIcon size={17} />
                          Choose image
                        </button>

                        <span className="image-upload-formats">
                          JPEG, PNG or WEBP
                          {' · '}
                          Maximum 5 MB
                        </span>
                      </div>
                    ) : (
                      /* =================================
                         SELECTED IMAGE PREVIEW
                      ================================= */

                      <div
                        className={`image-preview-card ${
                          isDragging
                            ? 'dragging'
                            : ''
                        }`}
                        onDragEnter={handleDragEnter}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                      >
                        <div className="image-preview-container">
                          {imagePreview ? (
                            <img
                              className="image-preview"
                              src={imagePreview}
                              alt="Selected opportunity advertisement"
                            />
                          ) : (
                            <div className="image-preview-placeholder">
                              <ImageIcon size={36} />
                            </div>
                          )}
                        </div>

                        <div className="image-preview-info">
                          <div className="image-file-icon">
                            <ImageIcon size={23} />
                          </div>

                          <div className="image-file-details">
                            <strong
                              title={selectedImage.name}
                            >
                              {selectedImage.name}
                            </strong>

                            <span>
                              {formatFileSize(
                                selectedImage.size
                              )}
                              {' · '}
                              Ready to extract
                            </span>
                          </div>

                          <button
                            type="button"
                            className="icon-button image-remove-button"
                            onClick={removeSelectedImage}
                            disabled={busy}
                            aria-label="Remove image"
                            title="Remove image"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>

                        <button
                          type="button"
                          className="image-replace-button"
                          onClick={openFilePicker}
                          disabled={busy}
                        >
                          Choose a different image
                        </button>
                      </div>
                    )}

                    {/* IMAGE QUALITY GUIDANCE */}

                    <p className="extraction-hint">
                      <Info size={15} />

                      For better results, use a clear
                      image with readable text and
                      visible application deadlines.
                    </p>

                    <p className="image-privacy-notice">
                      Your image is processed by AI
                      for extraction and is not
                      permanently stored by Opportune.
                      Avoid uploading sensitive personal
                      information.
                    </p>
                  </div>
                )}

                {/* =====================================
                    EXTRACTION ERRORS
                ===================================== */}

                {extractError && (
                  <p
                    role="alert"
                    className="extraction-error"
                    style={{ color: '#b83d2a' }}
                  >
                    {extractError}
                  </p>
                )}

                {/* =====================================
                    EXTRACT BUTTON
                ===================================== */}

                <button
                  className="primary-button extraction-submit-button"
                  type="submit"
                  disabled={
                    busy || !hasValidInput
                  }
                >
                  {extracting ? (
                    <LoaderCircle
                      size={18}
                      className="spin opportune-extract-spinner"
                    />
                  ) : (
                    <Sparkles size={18} />
                  )}

                  {extracting
                    ? inputType === 'image'
                      ? 'Reading your image...'
                      : 'Extracting details...'
                    : 'Extract details'}
                </button>

                {extracting && (
                  <p
                    className="extraction-loading-message"
                    role="status"
                    aria-live="polite"
                  >
                    AI is analyzing your opportunity.
                    Please keep this window open.
                  </p>
                )}
              </form>
            ) : (
              /* =====================================
                  REVIEW / EDIT OPPORTUNITY FORM
              ===================================== */

              <form onSubmit={handleSave}>

                {/* EXTRACTION SUCCESS MESSAGE */}

                {editingOpportunityId === null && (
                  <div className="extraction-success-banner">
                    <Check size={19} />

                    <div>
                      <strong>
                        Extraction complete
                      </strong>

                      <p>
                        Check the information below
                        and correct any missing or
                        inaccurate details.
                      </p>
                    </div>
                  </div>
                )}

                {/* AI WARNINGS */}

                {warnings.length > 0 && (
                  <div
                    className="extraction-warnings"
                    role="status"
                  >
                    <div className="extraction-warning-heading">
                      <AlertTriangle size={19} />
                      <strong>
                        Please review these details
                      </strong>
                    </div>

                    <ul>
                      {warnings.map(
                        (warning, index) => (
                          <li key={`${index}-${warning}`}>
                            {warning}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {/* SOURCE IMAGE REFERENCE */}

                {editingOpportunityId === null &&
                  selectedImage &&
                  imagePreview && (
                    <details className="review-source-image">
                      <summary>
                        <ImageIcon size={17} />
                        View original image
                      </summary>

                      <img
                        src={imagePreview}
                        alt="Original opportunity image for comparison"
                      />
                    </details>
                  )}

                {/* TITLE */}

                <label htmlFor="draft-title">
                  Title *
                </label>

                <input
                  id="draft-title"
                  style={fieldStyle}
                  required
                  value={draft.title || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      title: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* ORGANIZATION */}

                <label htmlFor="draft-org">
                  Organization
                </label>

                <input
                  id="draft-org"
                  style={fieldStyle}
                  value={draft.organization || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      organization: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* OPPORTUNITY TYPE */}

                <label htmlFor="draft-type">
                  Opportunity type
                </label>

                <select
                  id="draft-type"
                  style={fieldStyle}
                  value={(
                    draft.opportunity_type || 'other'
                  ).toLowerCase()}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      opportunity_type:
                        event.target.value,
                    })
                  }
                  disabled={saving}
                >
                  {OPPORTUNITY_TYPES.map(
                    (type) => (
                      <option
                        key={type}
                        value={type.toLowerCase()}
                      >
                        {type}
                      </option>
                    )
                  )}
                </select>

                {/* DEADLINE */}

                <label htmlFor="draft-deadline">
                  Deadline
                </label>

                <input
                  id="draft-deadline"
                  style={fieldStyle}
                  type="date"
                  value={draft.deadline || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      deadline: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* DESCRIPTION */}

                <label htmlFor="draft-description">
                  Description
                </label>

                <textarea
                  id="draft-description"
                  style={{
                    ...fieldStyle,
                    resize: 'vertical',
                  }}
                  rows={3}
                  value={draft.description || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      description: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* ELIGIBILITY */}

                <label htmlFor="draft-eligibility">
                  Eligibility
                </label>

                <textarea
                  id="draft-eligibility"
                  style={{
                    ...fieldStyle,
                    resize: 'vertical',
                  }}
                  rows={2}
                  value={draft.eligibility || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      eligibility: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* SOURCE URL */}

                <label htmlFor="draft-source-url">
                  Source URL
                </label>

                <input
                  id="draft-source-url"
                  style={fieldStyle}
                  type="url"
                  placeholder="Optional source link"
                  value={draft.source_url || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      source_url: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* APPLICATION URL */}

                <label htmlFor="draft-application-url">
                  Application URL
                </label>

                <input
                  id="draft-application-url"
                  style={fieldStyle}
                  type="url"
                  placeholder="Optional application link"
                  value={draft.application_url || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      application_url:
                        event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* LOCATION */}

                <label htmlFor="draft-location">
                  Location
                </label>

                <input
                  id="draft-location"
                  style={fieldStyle}
                  value={draft.location || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      location: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* BENEFITS */}

                <label htmlFor="draft-benefits">
                  Benefits
                </label>

                <textarea
                  id="draft-benefits"
                  style={{
                    ...fieldStyle,
                    resize: 'vertical',
                  }}
                  rows={3}
                  value={draft.benefits || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      benefits: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {/* REQUIRED DOCUMENTS */}

                <label htmlFor="draft-documents">
                  Required documents (one per line)
                </label>

                <textarea
                  id="draft-documents"
                  style={{
                    ...fieldStyle,
                    resize: 'vertical',
                  }}
                  rows={3}
                  placeholder={
                    'CV\nMotivation letter\nAcademic transcript'
                  }
                  value={(
                    draft.required_documents || []
                  ).join('\n')}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      required_documents:
                        event.target.value.split('\n'),
                    })
                  }
                  onBlur={() =>
                    setDraft((current) => ({
                      ...current,
                      required_documents: (
                        current.required_documents || []
                      )
                        .map((document) =>
                          document.trim()
                        )
                        .filter(Boolean),
                    }))
                  }
                  disabled={saving}
                />

                {/* APPLICATION STATUS */}

                <label htmlFor="draft-status">
                  Application status
                </label>

                <select
                  id="draft-status"
                  style={fieldStyle}
                  value={draft.status || 'saved'}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      status: event.target.value,
                    })
                  }
                  disabled={saving}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>

                {/* PERSONAL NOTES */}

                <label htmlFor="draft-notes">
                  Personal notes
                </label>

                <textarea
                  id="draft-notes"
                  style={{
                    ...fieldStyle,
                    resize: 'vertical',
                  }}
                  rows={3}
                  placeholder="What do you need to prepare or remember?"
                  value={draft.notes || ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      notes: event.target.value,
                    })
                  }
                  disabled={saving}
                />

                {extractError && (
                  <p
                    role="alert"
                    style={{ color: '#b83d2a' }}
                  >
                    {extractError}
                  </p>
                )}

                {/* FORM ACTIONS */}

                <div
                  style={{
                    display: 'flex',
                    gap: 12,
                    justifyContent: 'flex-end',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      if (
                        editingOpportunityId !== null
                      ) {
                        closeOpportunityForm()
                      } else {
                        setDraft(null)
                        setExtractError('')
                      }
                    }}
                    disabled={saving}
                  >
                    {editingOpportunityId !== null
                      ? 'Cancel'
                      : 'Back'}
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? (
                      <LoaderCircle
                        size={18}
                        className="spin opportune-extract-spinner"
                      />
                    ) : (
                      <Check size={18} />
                    )}

                    {saving
                      ? 'Saving...'
                      : editingOpportunityId !== null
                        ? 'Save changes'
                        : 'Save opportunity'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {/* =====================================
          OPPORTUNITY DETAILS MODAL
      ===================================== */}

      {selectedOpportunity && (
        <div
          style={modalBackdropStyle}
          onMouseDown={() =>
            setSelectedOpportunity(null)
          }
        >
          <section
            style={modalStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="details-title"
            onMouseDown={(event) =>
              event.stopPropagation()
            }
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <div className="eyebrow">
                  <Bookmark size={15} />
                  OPPORTUNITY DETAILS
                </div>

                <h2
                  id="details-title"
                  style={{ marginBottom: 6 }}
                >
                  {selectedOpportunity.title}
                </h2>

                <p style={{ marginTop: 0 }}>
                  {selectedOpportunity.organization ||
                    'Organization not specified'}
                </p>
              </div>

              <button
                type="button"
                className="icon-button"
                aria-label="Close details"
                onClick={() =>
                  setSelectedOpportunity(null)
                }
              >
                <X size={19} />
              </button>
            </div>

            {[
              [
                'Type',
                getType(selectedOpportunity),
              ],
              [
                'Deadline',
                formatDeadline(
                  selectedOpportunity.deadline
                ),
              ],
              [
                'Location',
                selectedOpportunity.location ||
                  'Not specified',
              ],
              [
                'Description',
                selectedOpportunity.description ||
                  'Not specified',
              ],
              [
                'Eligibility',
                selectedOpportunity.eligibility ||
                  'Not specified',
              ],
              [
                'Benefits',
                selectedOpportunity.benefits ||
                  'Not specified',
              ],
              [
                'Required documents',
                Array.isArray(
                  selectedOpportunity.required_documents
                ) &&
                selectedOpportunity.required_documents
                  .length > 0
                  ? selectedOpportunity
                      .required_documents.join(', ')
                  : 'Not specified',
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                style={{
                  padding: '12px 0',
                  borderBottom:
                    '1px solid #e0eeeb',
                }}
              >
                <strong
                  style={{
                    display: 'block',
                    marginBottom: 5,
                  }}
                >
                  {label}
                </strong>

                <span>{value}</span>
              </div>
            ))}

            {/* OPPORTUNITY ACTIONS */}

            <div
              style={{
                display: 'flex',
                gap: 12,
                justifyContent: 'flex-end',
                marginTop: 20,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setSelectedOpportunity(null)
                }
              >
                Close
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  openEditModal(selectedOpportunity)
                }
              >
                <Pencil size={16} />
                Edit opportunity
              </button>

              {(selectedOpportunity.application_url ||
                selectedOpportunity.source_url) && (
                <a
                  className="primary-button"
                  href={
                    selectedOpportunity.application_url ||
                    selectedOpportunity.source_url
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    textDecoration: 'none',
                  }}
                >
                  Open opportunity
                  <ExternalLink size={17} />
                </a>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
