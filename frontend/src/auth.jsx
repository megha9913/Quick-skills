import { useEffect, useRef, useState } from 'react'
import { AuthContext } from './authContext'
import {
  getCurrentAccount,
  loginAccount,
  logoutAccount,
  registerAccount,
} from './services/authService'
import {
  clearQuickSkillUserData,
  getAuthToken,
} from './services/apiClient'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const currentUserIdRef = useRef(user?.id)
  const restoreRequestRef = useRef(0)
  const authGenerationRef = useRef(0)

  useEffect(() => {
    currentUserIdRef.current = user?.id
  }, [user?.id])

  const invalidatePendingAuth = () => {
    restoreRequestRef.current += 1
    authGenerationRef.current += 1
  }

  const restoreSession = async (expectedToken = getAuthToken()) => {
    if (!expectedToken) {
      setIsLoading(false)
      return
    }

    const requestId = ++restoreRequestRef.current
    const generation = authGenerationRef.current
    setIsLoading(true)

    try {
      const currentUser = await getCurrentAccount()
      if (
        requestId !== restoreRequestRef.current ||
        generation !== authGenerationRef.current ||
        getAuthToken() !== expectedToken
      ) {
        return
      }
      currentUserIdRef.current = currentUser.id
      setUser(currentUser)
    } catch (error) {
      if (
        requestId === restoreRequestRef.current &&
        generation === authGenerationRef.current &&
        error.response?.status === 401
      ) {
        clearQuickSkillUserData()
        currentUserIdRef.current = null
        setUser(null)
        window.dispatchEvent(new Event('quickskills:account-cleared'))
      }
    } finally {
      if (
        requestId === restoreRequestRef.current &&
        generation === authGenerationRef.current
      ) {
        setIsLoading(false)
      }
    }
  }

  useEffect(() => {
    restoreSession()

    const handleUnauthorized = () => {
      invalidatePendingAuth()
      clearQuickSkillUserData()
      currentUserIdRef.current = null
      setUser(null)
      setIsLoading(false)
      window.dispatchEvent(new Event('quickskills:account-cleared'))
    }

    window.addEventListener('quickskills:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener(
        'quickskills:unauthorized',
        handleUnauthorized,
      )
    }
  }, [])

  const login = async ({ email, password }) => {
    const currentUser = await loginAccount({ email, password })
    currentUserIdRef.current = currentUser.id
    setUser(null)
    setUser(currentUser)
    return currentUser
  }

  const register = async ({ name, email, password }) => {
    const currentUser = await registerAccount({ name, email, password })
    currentUserIdRef.current = currentUser.id
    setUser(null)
    setUser(currentUser)
    return currentUser
  }

  const updateUser = (updates) => {
    setUser((current) => ({ ...current, ...updates }))
  }

  const logout = async () => {
    try {
      await logoutAccount()
    } finally {
      clearQuickSkillUserData()
      setUser(null)
      window.dispatchEvent(new Event('quickskills:account-cleared'))
    }
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: Boolean(user),
        isLoading,
        user,
        login,
        register,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

