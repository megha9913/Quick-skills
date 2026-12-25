import { useCallback, useLayoutEffect, useState } from 'react'
import { ThemeContext } from './themeContext'
import { useAuth } from './useAuth'

const THEME_PREFIX = 'quickskills:theme:'
const LAST_USER_KEY = 'quickskills:last-user-id'
const LAST_THEME_KEY = 'quickskills:theme:last'

function getSystemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function getInitialTheme(userId) {
  try {
    const storedTheme = userId
      ? window.localStorage.getItem(`${THEME_PREFIX}${userId}`)
      : window.localStorage.getItem(LAST_THEME_KEY)

    return storedTheme === 'light' || storedTheme === 'dark'
      ? storedTheme
      : getSystemTheme()
  } catch {
    return getSystemTheme()
  }
}

function applyTheme(theme) {
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.style.colorScheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isDark ? '#18181B' : '#7C3AED')
}

export function ThemeProvider({ children }) {
  const { user } = useAuth()
  return (
    <ThemeProviderForAccount key={user?.id || 'guest'} userId={user?.id}>
      {children}
    </ThemeProviderForAccount>
  )
}

function ThemeProviderForAccount({ children, userId }) {
  const [theme, setThemeState] = useState(() => getInitialTheme(userId))

  useLayoutEffect(() => {
    applyTheme(theme)
    if (userId) {
      try {
        window.localStorage.setItem(LAST_USER_KEY, userId)
      } catch {
        // The selected theme remains active for this session.
      }
    }
  }, [theme, userId])

  const setTheme = useCallback(
    (nextTheme) => {
      const normalizedTheme =
        nextTheme === 'dark' ? 'dark' : 'light'
      setThemeState(normalizedTheme)
      applyTheme(normalizedTheme)

      try {
        window.localStorage.setItem(LAST_THEME_KEY, normalizedTheme)
        if (userId) {
          window.localStorage.setItem(
            `${THEME_PREFIX}${userId}`,
            normalizedTheme,
          )
          window.localStorage.setItem(LAST_USER_KEY, userId)
        }
      } catch {
        // The selected theme remains active for this session.
      }
    },
    [userId],
  )

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }, [setTheme, theme])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
