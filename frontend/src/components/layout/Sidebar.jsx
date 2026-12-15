
import { useState } from 'react'

import {
  AlarmClock,
  ArrowRight,
  Bookmark,
  CalendarDays,
  CircleHelp,
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  Mail,
  Sparkles,
  NotebookPen,
  UserRound,
} from 'lucide-react'

import EmailReminderCard from '../EmailReminderCard'

export default function Sidebar({
  activeNav,
  handleNav,
  totalClosingSoon,
  openAddModal,
  handleLogout,
}) {
  const [showEmailReminder, setShowEmailReminder] =
    useState(false)

  return (
    <>
      <aside className="sidebar">

        {/* BRAND */}

        <a
          className="brand"
          href="#home"
          aria-label="Opportune home"
          onClick={() => handleNav('Dashboard')}
        >
          <span className="brand-mark">
            <CalendarDays
              size={25}
              strokeWidth={2.7}
            />

            <span className="brand-spark">
              ✦
            </span>
          </span>

          <span>
            <strong>opportune</strong>
            <small>YOUR FUTURE, ON TRACK</small>
          </span>
        </a>

        {/* WORKSPACE NAVIGATION */}

        <div className="sidebar-label">
          WORKSPACE
        </div>

        <nav
          className="nav-list"
          aria-label="Main navigation"
        >
          {[
            {
              name: 'Dashboard',
              icon: LayoutDashboard,
            },
            {
              name: 'My opportunities',
              icon: Bookmark,
            },
            {
              name: 'My Notes',
              icon: NotebookPen,
            },
            {
              name: 'Deadlines',
              icon: AlarmClock,
            },
          ].map(({ name, icon: Icon }) => (
            <button
              key={name}
              type="button"
              className={`nav-item ${
                activeNav === name
                  ? 'active'
                  : ''
              }`}
              aria-current={
                activeNav === name
                  ? 'page'
                  : undefined
              }
              onClick={() => handleNav(name)}
            >
              <Icon size={19} />

              <span>{name}</span>

              {name === 'Deadlines' && (
                <span className="nav-count">
                  {totalClosingSoon}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* PERSONAL SPACE */}

        <div className="sidebar-label second-label">
          YOUR SPACE
        </div>

        <nav
          className="nav-list"
          aria-label="Your personal space"
        >
          {/* FAVORITES */}

          <button
            type="button"
            className={`nav-item ${
              activeNav === 'Favorites'
                ? 'active'
                : ''
            }`}
            aria-current={
              activeNav === 'Favorites'
                ? 'page'
                : undefined
            }
            onClick={() =>
              handleNav('Favorites')
            }
          >
            <Heart size={19} />
            <span>Favorites</span>
          </button>

          {/* DOCUMENTS */}

          <button
            type="button"
            className={`nav-item ${
              activeNav === 'Documents'
                ? 'active'
                : ''
            }`}
            aria-current={
              activeNav === 'Documents'
                ? 'page'
                : undefined
            }
            onClick={() =>
              handleNav('Documents')
            }
          >
            <FileText size={19} />
            <span>Documents</span>
          </button>

          {/* MY PROFILE */}

          <button
            type="button"
            className={`nav-item ${
              activeNav === 'My Profile'
                ? 'active'
                : ''
            }`}
            aria-current={
              activeNav === 'My Profile'
                ? 'page'
                : undefined
            }
            onClick={() =>
              handleNav('My Profile')
            }
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </button>
        </nav>

        {/* SIDEBAR BOTTOM */}

        <div className="sidebar-bottom">

          {/* ADD OPPORTUNITY */}

          <div className="mascot-card">
            <div className="mascot-star">
              ✦
            </div>

            <Sparkles size={24} />

            <strong>Big dreams?</strong>

            <span>
              Let's keep track of every single one.
            </span>

            <button
              type="button"
              onClick={openAddModal}
            >
              Add one
              <ArrowRight size={15} />
            </button>
          </div>

          {/* EMAIL REMINDERS */}

          <button
            type="button"
            className="email-reminder-cta"
            onClick={() =>
              setShowEmailReminder(true)
            }
            aria-haspopup="dialog"
            aria-expanded={showEmailReminder}
          >
            <span className="email-reminder-cta-icon">
              <Mail size={18} />
            </span>

            <span>
              <strong>
                Stay notified, don't miss out!
              </strong>

              <small>
                Link your email for deadline reminders.
              </small>
            </span>

            <span aria-hidden="true">
              →
            </span>
          </button>

          {/* HELP AND TIPS */}

          <button
            type="button"
            className={`nav-item help-item ${
              activeNav === 'Help & tips'
                ? 'active'
                : ''
            }`}
            aria-current={
              activeNav === 'Help & tips'
                ? 'page'
                : undefined
            }
            onClick={() =>
              handleNav('Help & tips')
            }
          >
            <CircleHelp size={19} />
            <span>Help & tips</span>
          </button>

          {/* LOGOUT */}

          <button
            type="button"
            className="profile profile-button"
            onClick={handleLogout}
            title="Sign out"
          >
            <div className="avatar">O</div>

            <div className="profile-copy">
              <strong>Opportunity hunter</strong>

              <span>
                Sign out of Opportune
              </span>
            </div>

            <LogOut
              size={17}
              className="logout-icon"
            />
          </button>
        </div>
      </aside>

      {/* EMAIL REMINDER MODAL */}

      {showEmailReminder && (
        <EmailReminderCard
          onClose={() =>
            setShowEmailReminder(false)
          }
        />
      )}
    </>
  )
}
