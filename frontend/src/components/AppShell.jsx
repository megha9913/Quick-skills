import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeftRight, Bell, CalendarDays, ChevronRight, LayoutDashboard, LogOut, Menu, MessageCircle, Search, Settings, Star, UserRound, Users, X } from 'lucide-react'
import { useAuth } from '../useAuth'
import { useAppState } from '../useAppState'
import Avatar from './Avatar'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/explore', label: 'Explore Students', icon: Users },
  { to: '/requests', label: 'Exchange Requests', icon: ArrowLeftRight },
  { to: '/exchanges', label: 'My Exchanges', icon: ArrowLeftRight },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/sessions', label: 'Learning Sessions', icon: CalendarDays },
  { to: '/reviews', label: 'Reviews & Ratings', icon: Star },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/profile', label: 'My Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/explore': 'Explore Students',
  '/requests': 'Exchange Requests',
  '/exchanges': 'My Exchanges',
  '/messages': 'Messages',
  '/profile': 'My Profile',
  '/sessions': 'Learning Sessions',
  '/favorites': 'Favorites',
  '/notifications': 'Notifications',
  '/reviews': 'Reviews & Ratings',
  '/settings': 'Settings',
}

export default function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const { user } = useAuth()
  const { unreadCount, notificationsError } = useAppState()
  const title = PAGE_TITLES[location.pathname] || 'QuickSkill'

  const closeSidebar = () => setSidebarOpen(false)

  return (
    <div className="min-h-screen flex bg-surface-subtle text-on-surface">
      {sidebarOpen && <button className="fixed inset-0 z-30 bg-on-surface/40 dark:bg-black/60 lg:hidden" aria-label="Close navigation" onClick={closeSidebar} />}
      <aside className={`fixed lg:sticky top-0 z-40 h-screen w-64 shrink-0 bg-surface dark:bg-surface-nav border-r border-outline-variant transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="mb-6 flex items-center justify-between">
              <NavLink to="/dashboard" onClick={closeSidebar} className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-white shadow-sm"><ArrowLeftRight size={20} /></span>
                <span><span className="block font-headline text-lg font-bold leading-none">QuickSkill</span><span className="mt-1 block text-xs text-on-surface-variant">Learn Together.</span></span>
              </NavLink>
              <button className="p-2 lg:hidden" onClick={closeSidebar} aria-label="Close navigation"><X size={20} /></button>
            </div>
            <nav className="flex flex-col gap-1" aria-label="Main navigation">
              {navItems.map(({ to, label, icon: Icon }) => {
                const active =
                  to === '/profile'
                    ? location.pathname === '/profile'
                    : location.pathname === to
                return (
                <NavLink key={to} to={to} onClick={closeSidebar} title={to === '/notifications' && notificationsError ? notificationsError : undefined} className={() => `flex items-center justify-between rounded px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'}`}>
                  <span className="flex items-center gap-3"><Icon size={17} />{label}</span>
                  {to === '/notifications' && unreadCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-white">{unreadCount}</span>}
                </NavLink>
                )
              })}
            </nav>
          </div>
          <NavLink to="/profile" className="flex items-center gap-3 rounded p-2 hover:bg-surface-container">
            <Avatar name={user?.name} profileImage={user?.profileImage} className="h-9 w-9 text-sm" />
            <span className="min-w-0"><span className="block text-sm font-semibold">{user?.name || 'Student'}</span><span className="block text-xs text-on-surface-variant">Student</span></span>
            <ChevronRight size={16} className="ml-auto text-on-surface-variant" />
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-outline-variant bg-surface dark:bg-surface-nav px-4 md:px-6">
          <button className="rounded border border-outline-variant p-2 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <h1 className="font-headline text-xl font-semibold">{title}</h1>
          <PageHeaderActions />
        </header>
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

    </div>
  )
}

function PageHeaderActions() {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const { logout, user } = useAuth()
  const { unreadCount, notificationsError } = useAppState()

  useEffect(() => {
    const closeMenu = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setProfileMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    return () => document.removeEventListener('pointerdown', closeMenu)
  }, [])

  const goTo = (path) => {
    setProfileMenuOpen(false)
    navigate(path)
  }

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to log out?')) return
    setProfileMenuOpen(false)
    try {
      await logout()
    } catch (error) {
      console.error('Unable to notify the backend about logout:', error)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="ml-auto flex items-center gap-2">
      <NavLink to="/explore" aria-label="Search students" className="grid h-10 w-10 place-items-center rounded border border-outline-variant dark:bg-surface-container dark:hover:border-primary-accent hover:text-primary"><Search size={18} /></NavLink>
      <NavLink to="/notifications" aria-label={notificationsError ? 'Notifications; unread count unavailable' : `Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`} title={notificationsError || undefined} className="relative grid h-10 w-10 place-items-center rounded border border-outline-variant dark:bg-surface-container dark:hover:border-primary-accent hover:text-primary"><Bell size={18} />{unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] text-white">{unreadCount}</span>}</NavLink>
      <div ref={menuRef} className="relative hidden sm:block">
        <button onClick={() => setProfileMenuOpen((current) => !current)} aria-expanded={profileMenuOpen} aria-haspopup="menu" className="flex items-center gap-2 rounded-full border border-outline-variant dark:bg-surface-container py-1 pl-1.5 pr-3 hover:border-primary dark:hover:border-primary-accent"><Avatar name={user?.name} profileImage={user?.profileImage} className="h-7 w-7 text-xs" /><span className="text-xs font-semibold">{user?.name?.split(' ')[0] || 'Student'}</span></button>
        {profileMenuOpen && (
          <div role="menu" className="absolute right-0 top-12 w-48 rounded-lg border border-outline-variant bg-surface p-2 shadow-lg">
            <button role="menuitem" onClick={() => goTo('/profile')} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm hover:bg-surface-container"><UserRound size={17} />My Profile</button>
            <button role="menuitem" onClick={() => goTo('/settings')} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm hover:bg-surface-container"><Settings size={17} />Settings</button>
            <div className="my-1 border-t border-outline-variant" />
            <button role="menuitem" onClick={handleLogout} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm text-error hover:bg-error-container"><LogOut size={17} />Logout</button>
          </div>
        )}
      </div>
    </div>
  )
}
