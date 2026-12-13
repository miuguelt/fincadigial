import { useState, useEffect, ReactNode, useCallback, useRef, useMemo } from "react"
import { AuthContext } from "./AuthContext"
export { AuthContext }
import { useNavigate } from "react-router-dom"
import { User, AuthContextType, Role, role as RoleType } from "@/entities/user/model/types"
import { getUserProfile, normalizeRole, authServiceLogout, refreshToken } from "@/features/auth/api/auth.service"
import { locationService } from "@/entities/user/api/location.service"
import { geofenceService } from "@/shared/api/offline/GeofenceService"
import sse from "@/lib/events"
import { isDevelopment } from "@/shared/utils/envConfig"
import { roleCanPermission } from "@/shared/lib/rbac"
import { markAuthGateReady, markAuthGateUnauthenticated } from "@/shared/api/client/authGate"
import { AUTH_OFFLINE_SNAPSHOT_KEY } from "@/shared/api/client/settings"

// AuthContext imported from separate file

import { prefetchRoleRoutes } from "@/app/providers/auth/prefetchRoutes"

// Persistencia ligera de usuario autenticado (sin tokens) en sessionStorage (se borra al cerrar el navegador)
const LS_AUTH_USER_KEY = 'auth:user'
const LS_AUTH_TTL = 24 * 60 * 60 * 1000 // 24 horas (TTL dentro de la sesión del navegador)
const LS_AUTH_RECENT_TS = 'auth:recent_ts'
const AUTH_SESSION_ACTIVE_KEY = 'auth:session_active'
const RECENT_WINDOW_MS = 2000 // evitar revalidación inmediata (2s) tras login
// Caché en memoria para reducir llamadas a /auth/me (1 hora)
const USER_CACHE_TTL = 60 * 60 * 1000 // 1 hora en memoria
const LS_USER_CACHE_KEY = 'auth:user:cache'
const OFFLINE_USER_SNAPSHOT_TTL = 7 * 24 * 60 * 60 * 1000 // 7 días de gracia offline en finca (solo perfil, sin tokens)
// DEV-only session key set by main.tsx via query params (devRole/impersonate/role)
const DEV_USER_SESSION_KEY = 'dev_user_data_session'

// Implementación real de helpers de localStorage con tolerancia a entornos sin storage
const ssGet = (k: string): string | null => {
  try {
    if (typeof window === 'undefined' || !('sessionStorage' in window)) return null
    const v = window.sessionStorage.getItem(k)
    return v && v.trim() ? v : null
  } catch {
    return null
  }
}
const ssSet = (k: string, v: string) => {
  try {
    if (typeof window === 'undefined' || !('sessionStorage' in window)) return
    window.sessionStorage.setItem(k, v)
  } catch { /* noop */ }
}
const ssRemove = (k: string) => {
  try {
    if (typeof window === 'undefined' || !('sessionStorage' in window)) return
    window.sessionStorage.removeItem(k)
  } catch { /* noop */ }
}

function safeJsonParse<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// Caché de usuario con TTL de 1 hora para reducir llamadas a /auth/me
const setCachedUser = (u: User | null) => {
  try {
    if (!u) {
      ssRemove(LS_USER_CACHE_KEY)
      return
    }
    const payload = { user: u, cachedAt: Date.now() }
    ssSet(LS_USER_CACHE_KEY, JSON.stringify(payload))
  } catch { /* noop */ }
}

const getCachedUser = (): User | null => {
  try {
    const parsed = safeJsonParse<{ user?: User; cachedAt?: number }>(ssGet(LS_USER_CACHE_KEY))
    if (!parsed) return null
    const cachedAt = Number(parsed?.cachedAt || 0)
    const age = Date.now() - cachedAt

    if (!cachedAt || age > USER_CACHE_TTL) {
      // Expirado (> 1 hora): limpiar y devolver null
      ssRemove(LS_USER_CACHE_KEY)
      return null
    }

    return parsed?.user || null
  } catch {
    return null
  }
}

const invalidateUserCache = () => {
  ssRemove(LS_USER_CACHE_KEY)
}

const AUTO_LOGIN_BLOCK_KEY = 'auth:auto_login_block';
const blockAutoLogin = () => {
  try { sessionStorage.setItem(AUTO_LOGIN_BLOCK_KEY, '1'); } catch { /* noop */ }
};
const clearAutoLoginBlock = () => {
  try { sessionStorage.removeItem(AUTO_LOGIN_BLOCK_KEY); } catch { /* noop */ }
};
const isAutoLoginBlocked = (): boolean => {
  try { return sessionStorage.getItem(AUTO_LOGIN_BLOCK_KEY) === '1'; } catch { return false; }
};

const persistOfflineUserSnapshot = (u: User | null) => {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return
    if (!u) {
      window.localStorage.removeItem(AUTH_OFFLINE_SNAPSHOT_KEY)
      return
    }
    const { id, fullname, identification, role, status, finca_id, finca_name, fincas, finca_memberships } = u as any
    const snapshot = { id, fullname, identification, role, status, finca_id, finca_name, fincas, finca_memberships }
    window.localStorage.setItem(AUTH_OFFLINE_SNAPSHOT_KEY, JSON.stringify({ user: snapshot, ts: Date.now() }))
  } catch { /* noop */ }
}

const readOfflineUserSnapshot = (): User | null => {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return null
    const parsed = safeJsonParse<{ user?: User; ts?: number }>(window.localStorage.getItem(AUTH_OFFLINE_SNAPSHOT_KEY))
    if (!parsed?.user) return null
    const ts = Number(parsed?.ts || 0)
    if (!ts || (Date.now() - ts) > OFFLINE_USER_SNAPSHOT_TTL) {
      window.localStorage.removeItem(AUTH_OFFLINE_SNAPSHOT_KEY)
      return null
    }
    return parsed.user
  } catch {
    return null
  }
}

const persistUser = (u: User | null) => {
  try {
    if (!u) {
      ssRemove(LS_AUTH_USER_KEY)
      ssRemove(LS_AUTH_RECENT_TS)
      ssRemove(AUTH_SESSION_ACTIVE_KEY)
      invalidateUserCache()
      persistOfflineUserSnapshot(null)
      markAuthGateUnauthenticated()
      return
    }
    const payload = { user: u, ts: Date.now() }
    ssSet(LS_AUTH_USER_KEY, JSON.stringify(payload))
    // Marcar reciente para evitar revalidación inmediata en background
    ssSet(LS_AUTH_RECENT_TS, String(payload.ts))
    ssSet(AUTH_SESSION_ACTIVE_KEY, '1')
    // También cachear por 1 hora y guardar perfil de respaldo sin tokens para reabrir la PWA sin señal
    setCachedUser(u)
    persistOfflineUserSnapshot(u)
    markAuthGateReady()
  } catch { /* noop */ }
}

const readPersistedUser = (): User | null => {
  try {
    const parsed = safeJsonParse<{ user?: User; data?: User; ts?: number }>(ssGet(LS_AUTH_USER_KEY))
    if (!parsed) return null
    const ts = Number(parsed?.ts || 0)
    if (!ts || (Date.now() - ts) > LS_AUTH_TTL) {
      // Expirado: limpiar y devolver null
      ssRemove(LS_AUTH_USER_KEY)
      return null
    }
    return parsed?.user || parsed?.data || null
  } catch {
    return null
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [name, setName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const navigate = useNavigate()

  // Hacer que el role switch sea SOLO para entorno de desarrollo (ignorar flags en producción)
  const enableRoleSwitch = isDevelopment()

  const clearAuthState = useCallback(() => {
    setUser(null)
    setRole(null)
    setName(null)
    setIsAuthenticated(false)
    persistUser(null)
    blockAutoLogin()
  }, [])

  // Controller para cancelar llamadas /auth/me en curso cuando cambie la vista o se dispare nuevamente
  const meAbortRef = useRef<AbortController | null>(null)
  const last429AtRef = useRef<number>(0)
  const meActiveOptsRef = useRef<{ background?: boolean } | null>(null)
  // BroadcastChannel para coordinar entre pestañas
  const bcRef = useRef<any>(null)
  const lastInflightTxAtRef = useRef<number>(0)
  const lastInflightRxAtRef = useRef<number>(0)
  // Helper para enviar mensajes por BroadcastChannel
  const postBC = (type: string, payload?: any) => {
    if (!bcRef.current) return
    try { bcRef.current.postMessage({ type, payload, ts: Date.now() }) } catch { /* noop */ }
  }

  // Verificar estado de autenticación
  const checkAuthStatus = useCallback(async (opts?: { background?: boolean; force?: boolean }) => {
    // Si hay una verificación en primer plano en curso, no iniciar otra en background para no abortar y dejar loading activo
    if (opts?.background && meAbortRef.current && meActiveOptsRef.current && !meActiveOptsRef.current.background) {
      return
    }

    // Suprimir revalidación en background si otra pestaña anunció inflight recientemente
    const nowStart = Date.now()
    if (opts?.background && lastInflightRxAtRef.current && (nowStart - lastInflightRxAtRef.current) < INFLIGHT_SUPPRESSION_WINDOW_MS) {
      return
    }

    // NUEVO: Intentar usar caché de 1 hora antes de llamar al backend
    if (!opts?.force) {
      const cachedUser = getCachedUser()
      if (cachedUser) {
        // Caché válido: usar datos cacheados sin llamar al backend
        setUser(cachedUser)
        setRole(cachedUser.role || null)
        setName(cachedUser.fullname || null)
        setIsAuthenticated(true)
        setLoading(false)
        prefetchRoleRoutes(cachedUser.role)
        clearAutoLoginBlock()
        return
      }
    }

    if (isAutoLoginBlocked()) {
      setLoading(false)
      return
    }

    // Evitar revalidación inmediata justo después de persistir (p. ej. tras login)
    const recentTsRaw = ssGet(LS_AUTH_RECENT_TS)
    const recentTs = recentTsRaw ? parseInt(recentTsRaw, 10) : 0
    const withinRecent = recentTs > 0 && (Date.now() - recentTs) < RECENT_WINDOW_MS
    if (withinRecent && opts?.background) {
      // Saltar revalidación en background si está dentro de la ventana reciente
      return
    }

    // Respeta cooldown tras 429 para evitar spam de /auth/me
    const now = Date.now()
    const since429 = now - (last429AtRef.current || 0)
    if (last429AtRef.current && since429 < RATE_LIMIT_COOLDOWN_MS) {
      if (opts?.background) return
      const persisted = readPersistedUser()
      if (persisted) {
        setLoading(false)
        // Propagar cooldown para que otras pestañas también respeten
        postBC('me:cooldown', { untilTs: Date.now() + (RATE_LIMIT_COOLDOWN_MS - since429) })
        return
      }
      // Si no hay datos persistidos y no podemos llamar /auth/me por cooldown, liberar la UI
      setLoading(false)
      postBC('me:cooldown', { untilTs: Date.now() + (RATE_LIMIT_COOLDOWN_MS - since429) })
      return
    }

    // Cancelar petición anterior si existía SOLO si no estamos en el caso de evitar background sobre foreground
    if (meAbortRef.current) {
      try { meAbortRef.current.abort() } catch { /* no-op */ }
    }
    const ctrl = new AbortController()
    meAbortRef.current = ctrl
    meActiveOptsRef.current = { background: !!opts?.background }

    if (!opts?.background) setLoading(true)
    // Anunciar inflight para coordinar con otras pestañas
    postBC('me:inflight')
    lastInflightTxAtRef.current = Date.now()

    try {
      const profile = await getUserProfile({ signal: ctrl.signal, forceRefresh: !!opts?.force });
      if (meAbortRef.current !== ctrl || ctrl.signal.aborted) return

      const status = (profile as any)?.status
      const userFromApi = (profile as any)?.user ?? (profile as any)?.data?.user ?? null

      if (isDevelopment()) {
        console.debug('[Auth] /auth/me result:', { status, hasUser: !!userFromApi, rawRole: userFromApi?.role })
      }

      if (status === 429) {
        last429AtRef.current = Date.now()
        postBC('me:cooldown', { untilTs: Date.now() + RATE_LIMIT_COOLDOWN_MS })
        return
      }

      if (userFromApi) {
        const backendRole = userFromApi.role
        const canonRole = normalizeRole(backendRole) || (typeof backendRole === "string" ? backendRole : null)
        if (isDevelopment()) {
          console.debug('[Auth] normalizeRole:', { backendRole, canonRole, typeofBackendRole: typeof backendRole })
        }
        const normalizedUser = { ...userFromApi, role: canonRole } as User
        setUser(normalizedUser)
        setRole(canonRole)
        setName(normalizedUser.fullname)
        setIsAuthenticated(true)
        persistUser(normalizedUser)
        clearAutoLoginBlock()
        prefetchRoleRoutes(canonRole)
        // Compartir éxito con otras pestañas para evitar llamadas duplicadas
        postBC('me:success', { user: normalizedUser })
      } else {
        if (isDevelopment()) {
          console.debug('[Auth] /auth/me returned no user. status:', status)
        }
        if (status === 401) {
          // No cerrar sesión de forma agresiva si existe un usuario persistido (p.ej., cookies no disponibles temporalmente o desajuste de origen)
          const persisted = readPersistedUser()
          if (persisted && opts?.background) {
            if (isDevelopment()) {
              console.warn('[Auth] 401 en /auth/me en background. Intentando refrescar token antes de cerrar sesión.')
            }
            try {
              await refreshToken()
              const retryProfile = await getUserProfile({ forceRefresh: true })
              const retryUser = (retryProfile as any)?.user ?? (retryProfile as any)?.data?.user
              if (retryUser) {
                const backendRole = retryUser.role
                const canonRole = normalizeRole(backendRole) || (typeof backendRole === "string" ? backendRole : null)
                const normalizedUser = { ...retryUser, role: canonRole } as User
                setUser(normalizedUser)
                setRole(canonRole)
                setName(normalizedUser.fullname)
                setIsAuthenticated(true)
                persistUser(normalizedUser)
                clearAutoLoginBlock()
                prefetchRoleRoutes(canonRole)
                postBC('me:success', { user: normalizedUser })
                return
              }
            } catch (refreshErr) {
              if (isDevelopment()) {
                console.warn('[Auth] Falló reintento con refreshToken:', refreshErr)
              }
              clearAuthState()
            }
          } else {
            clearAuthState()
          }
        } else {
          // 404 (usuario eliminado de DB), 403, 500 — limpiar sesión siempre
          clearAuthState()
          // Limpiar localStorage/sessionStorage de auth
          try {
            const keysToRemove = ['finca_access_token', 'access_token', 'auth:user', 'auth:session_active', 'auth:user:cache', AUTH_OFFLINE_SNAPSHOT_KEY, 'dev_user_data_session']
            keysToRemove.forEach(k => {
              try { localStorage.removeItem(k) } catch { /* Storage may be blocked by browser policy. */ }
              try { sessionStorage.removeItem(k) } catch { /* Storage may be blocked by browser policy. */ }
            })
            // Limpiar cookies relacionadas
            document.cookie.split(';').forEach(c => {
              const name = c.trim().split('=')[0]
              if (name.includes('access_token') || name.includes('csrf') || name.includes('session')) {
                document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
                document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname}`
              }
            })
          } catch { /* Session cleanup is best effort. */ }
          navigate('/', { replace: true })
        }
      }
    } catch (error: any) {
      if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
        return
      }
      if (isDevelopment()) {
        console.error('[Auth] checkAuthStatus error:', error)
      }
      // Si el error es 404 significa que el usuario fue eliminado de la DB
      const isUserNotFound = error?.response?.status === 404 || error?.status === 404
      if (isUserNotFound) {
        clearAuthState()
        try {
          const keysToRemove = ['finca_access_token', 'access_token', 'auth:user', 'auth:session_active', 'auth:user:cache', AUTH_OFFLINE_SNAPSHOT_KEY, 'dev_user_data_session']
          keysToRemove.forEach(k => {
            try { localStorage.removeItem(k) } catch { /* Storage may be blocked by browser policy. */ }
            try { sessionStorage.removeItem(k) } catch { /* Storage may be blocked by browser policy. */ }
          })
          document.cookie.split(';').forEach(c => {
            const name = c.trim().split('=')[0]
            if (name.includes('access_token') || name.includes('csrf') || name.includes('session')) {
              document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
              document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname}`
            }
          })
        } catch { /* Session cleanup is best effort. */ }
        navigate('/', { replace: true })
        return
      }
      const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false
      const persisted = readPersistedUser() || (!error?.response && isOfflineNow ? readOfflineUserSnapshot() : null)
      if (persisted) {
        // Mantener estado actual; la sesión se revalidará cuando vuelva la señal
        setUser(persisted)
        setRole(persisted.role)
        setName(persisted.fullname)
        setIsAuthenticated(true)
        persistUser(persisted)
      } else {
        clearAuthState()
      }
    } finally {
      // Apagar loading si esta llamada es la activa y fue iniciada en primer plano
      if (meAbortRef.current === ctrl) {
        const activeIsForeground = meActiveOptsRef.current && !meActiveOptsRef.current.background
        if (activeIsForeground) setLoading(false)
      }
    }
  }, [clearAuthState, navigate])

  // Hidratar desde sessionStorage y revalidar en background
  useEffect(() => {
    // [DISABLED] Dev impersonation — la BD es la única fuente de verdad
    safeJsonParse(ssGet(DEV_USER_SESSION_KEY)) // limpia sin usar

    const isSessionActive = ssGet(AUTH_SESSION_ACTIVE_KEY) === '1'
    const persisted = readPersistedUser()
    const hasPotentialCookie = typeof document !== 'undefined' && (
      document.cookie.includes('csrf_access_token') ||
      document.cookie.includes('csrf_refresh_token') ||
      document.cookie.includes('access_token')
    )

    const offlineSnapshot = (
      typeof navigator !== 'undefined' &&
      navigator.onLine === false &&
      !isAutoLoginBlocked()
    ) ? readOfflineUserSnapshot() : null

    if (isSessionActive && persisted) {
      setUser(persisted)
      setRole(persisted.role)
      setName(persisted.fullname)
      setIsAuthenticated(true)
      setLoading(false) // evitar pantalla de carga si tenemos datos locales
      prefetchRoleRoutes(persisted.role)
      markAuthGateReady()
      // Revalidar en background respetando el caché de 1h para no saturar /auth/me
      checkAuthStatus({ background: true, force: false })
      return
    }

    if (offlineSnapshot) {
      setUser(offlineSnapshot)
      setRole(offlineSnapshot.role)
      setName(offlineSnapshot.fullname)
      setIsAuthenticated(true)
      persistUser(offlineSnapshot)
      setLoading(false)
      prefetchRoleRoutes(offlineSnapshot.role)
      return
    }

    if (!isAutoLoginBlocked() && (isSessionActive || hasPotentialCookie || persisted)) {
      checkAuthStatus()
    } else {
      clearAuthState()
      setLoading(false)
    }
    return () => {
      if (meAbortRef.current) {
        try { meAbortRef.current.abort() } catch { /* no-op */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Inicializar BroadcastChannel y listeners
  useEffect(() => {
    const BC = (globalThis as any).BroadcastChannel
    // Fallback si BroadcastChannel no está disponible: usar storage events
    if (!BC) {
      // Simular una interfaz mínima con postMessage para reutilizar postBC
      bcRef.current = {
        postMessage: (msg: any) => {
          try {
            const payload = { type: msg?.type, payload: msg?.payload, ts: Date.now() }
            localStorage.setItem(AUTH_BC_FALLBACK_KEY, JSON.stringify(payload))
          } catch { /* noop */ }
        }
      }

      const onMsg = (ev: any) => {
        const data = ev?.data || {}
        switch (data.type) {
          case 'me:inflight':
            lastInflightRxAtRef.current = Date.now()
            break
          case 'me:cooldown':
            last429AtRef.current = Date.now()
            setLoading(false)
            break
          case 'me:success': {
            const u = data?.payload?.user
            if (!u) break
            const canonRole = normalizeRole(u.role) || (typeof u.role === 'string' ? u.role : null)
            const normalizedUser = { ...u, role: canonRole } as User
            if (meAbortRef.current) { try { meAbortRef.current.abort() } catch { /* noop */ } }
            setUser(normalizedUser)
            setRole(canonRole)
            setName(normalizedUser.fullname)
            setIsAuthenticated(true)
            persistUser(normalizedUser)
            prefetchRoleRoutes(canonRole)
            setLoading(false)
            break
          }
          case 'logout': {
            const logout = async () => {
              try {
                await authServiceLogout()
                try { sse.close() } catch { /* noop */ }
                clearAuthState()
                postBC('logout')
                navigate('/', { replace: true })
                if (typeof window !== 'undefined') {
                  window.setTimeout(() => window.location.replace('/'), 50)
                }
              } catch {
                // noop
              }
            }
            logout()
            setLoading(false)
            break
          }
          default:
            break
        }
      }

      const onStorage = (e: StorageEvent) => {
        if (e.key !== AUTH_BC_FALLBACK_KEY || !e.newValue) return
        const parsed = safeJsonParse<any>(e.newValue)
        if (parsed) onMsg({ data: parsed })
      }
      window.addEventListener('storage', onStorage)

      return () => {
        window.removeEventListener('storage', onStorage)
      }
    }

    const bc = new BC(AUTH_BC_NAME)
    bcRef.current = bc

    const onMsg = (ev: any) => {
      const data = ev?.data || {}
      switch (data.type) {
        case 'me:inflight':
          lastInflightRxAtRef.current = Date.now()
          break
        case 'me:cooldown':
          last429AtRef.current = Date.now()
          setLoading(false)
          break
        case 'me:success': {
          const u = data?.payload?.user
          if (!u) break
          const canonRole = normalizeRole(u.role) || (typeof u.role === 'string' ? u.role : null)
          const normalizedUser = { ...u, role: canonRole } as User
          if (meAbortRef.current) { try { meAbortRef.current.abort() } catch { /* noop */ } }
          setUser(normalizedUser)
          setRole(canonRole)
          setName(normalizedUser.fullname)
          setIsAuthenticated(true)
          persistUser(normalizedUser)
          clearAutoLoginBlock()
          prefetchRoleRoutes(canonRole)
          setLoading(false)
          break
        }
        case 'logout': {
          const logout = async () => {
            try {
              // Llamar al endpoint /auth/logout para cerrar sesión en el backend
              await authServiceLogout();
              clearAuthState();
              postBC('logout');
              navigate('/', { replace: true });
              if (typeof window !== 'undefined') {
                window.setTimeout(() => window.location.replace('/'), 50);
              }
            } catch {
              // noop
            }
          }
          logout()
          setLoading(false)
          break
        }
        default:
          break
      }
    }

    // Compatibilidad con implementaciones de BroadcastChannel
    if (bc.addEventListener) {
      bc.addEventListener('message', onMsg)
    } else {
      bc.onmessage = onMsg
    }

    return () => {
      try { bc.close() } catch { /* noop */ }
    }
  }, [clearAuthState, navigate])

  // Login inmediato y redirección a rutas existentes según rol
  const login = useCallback((userData?: User, _token?: string, destination?: string) => {
    // Establecer estado inmediatamente con los datos proporcionados
    if (userData) {
      // Normalizar rol; si el backend retorna un rol desconocido (p. ej. "guest"), no lo forzamos a un rol válido
      const canon = normalizeRole((userData as any).role)
      const normalized = { ...userData, role: (canon || (userData as any).role) as any } as User
      setUser(normalized)
      setRole(normalized.role)
      setName(normalized.fullname)
      setIsAuthenticated(true)
      persistUser(normalized)
      clearAutoLoginBlock()
      markAuthGateReady()

      // Elegir destino por rol usando rutas que existen en AppRoutes.
      // Los roles de la finca aterrizan en Animales: es la vista de arranque
      // del proceso (inventario vivo) y la puerta de entrada al recorrido guiado.
      const roleToPath: Record<string, string> = {
        [Role.Administrador]: '/admin/animals',
        [Role.Propietario]: '/admin/animals',
        [Role.Capataz]: '/admin/animals',
        [Role.Instructor]: '/instructor/dashboard',
        [Role.Veterinario]: '/veterinario/dashboard',
        [Role.Aprendiz]: '/apprentice/dashboard',
        [Role.Operario]: '/operario/dashboard',
      }
      // Prefetch oportunista antes de navegar (no bloquea)
      prefetchRoleRoutes(normalized.role)
      const defaultDest = roleToPath[normalized.role as Role] || '/admin/animals'
      const dest = (destination && destination !== '/' && destination !== '/login') ? destination : defaultDest
      navigate(dest)
    } else {
      clearAuthState()
      navigate('/')
    }
  }, [clearAuthState, navigate])

  // Impersonate solo para DEV, cambia el estado local del rol
  const impersonateRole = useCallback((nextRole: RoleType) => {
    if (!enableRoleSwitch) return
    if (!user) return
    const newUser = { ...user, role: nextRole as any } as User
    setUser(newUser)
    setRole(newUser.role)
    setName(newUser.fullname)
    setIsAuthenticated(true)
    persistUser(newUser)
    clearAutoLoginBlock()
    prefetchRoleRoutes(newUser.role)
    const roleToPath: Record<string, string> = {
      [Role.Administrador]: '/admin/animals',
      [Role.Propietario]: '/admin/animals',
      [Role.Capataz]: '/admin/animals',
      [Role.Instructor]: '/instructor/dashboard',
      [Role.Veterinario]: '/veterinario/dashboard',
      [Role.Aprendiz]: '/apprentice/dashboard',
      [Role.Operario]: '/operario/dashboard',
    }
    const nextPath = roleToPath[newUser.role as Role] || '/admin/animals'
    navigate(nextPath, { replace: true })
  }, [enableRoleSwitch, navigate, user])

  // Chequeo de permisos por rol — matriz espejo de backend/app/utils/rbac.py
  const hasPermission = useCallback((permission: string) => {
    if (!user || !isAuthenticated) return false
    return roleCanPermission(user.role, permission)
  }, [user, isAuthenticated])

  // Logout: llama a /auth/logout, limpia estado y coordina con otras pestañas
  const logout = useCallback(async () => {
    try {
      await authServiceLogout()
    } catch {
      // ignore logout errors
    } finally {
      clearAuthState()
      postBC('logout')
      navigate('/', { replace: true })
      if (typeof window !== 'undefined') {
        window.setTimeout(() => window.location.replace('/'), 50)
      }
    }
  }, [clearAuthState, navigate])

  // Método para refrescar datos del usuario (invalidando caché)
  const refreshUserData = useCallback(async () => {
    invalidateUserCache()
    await checkAuthStatus({ force: true })
  }, [checkAuthStatus])

  // Al recuperar la señal tras operar sin conexión, revalidar la sesión en segundo plano
  useEffect(() => {
    if (typeof window === 'undefined' || !isAuthenticated) return
    const handleOnline = () => {
      void checkAuthStatus({ background: true, force: true })
    }
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [isAuthenticated, checkAuthStatus])

  const value = useMemo<AuthContextType>(() => ({
    user,
    role: (role as RoleType | null),
    name,
    loading,
    isAuthenticated,
    login,
    logout,
    checkAuthStatus,
    refreshUserData,
    enableRoleSwitch,
    hasPermission,
    impersonateRole: enableRoleSwitch ? impersonateRole : undefined,
  }), [user, role, name, loading, isAuthenticated, login, logout, checkAuthStatus, refreshUserData, enableRoleSwitch, hasPermission, impersonateRole])

  // Seguimiento de ubicación en background para Red Mesh (deshabilitado temporalmente)
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    // Temporalmente deshabilitado para evitar errores 404 durante login
    const reportLocation = async () => {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude, accuracy } = position.coords;

            // 1. Ejecutar check de Geofencing localmente
            geofenceService.checkLocation(latitude, longitude);

            // 2. Reportar a la red Mesh / Backend
            try {
              await locationService.reportLocation({
                latitude,
                longitude,
                accuracy
              });
            } catch (error) {
              // Encolado automáticamente por el service worker
            }
          },
          (error) => console.warn('[Location] Error al obtener posición:', error.message),
          { enableHighAccuracy: false, timeout: 10000 }
        );
      }
    };

    // Carga inicial de geocercas
    geofenceService.refreshFences();

    // Reporte inicial y luego cada 5 minutos
    reportLocation();
    const interval = setInterval(reportLocation, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [isAuthenticated, user]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

const RATE_LIMIT_COOLDOWN_MS = 60_000; // 60s de enfriamiento tras 429

const AUTH_BC_NAME = 'auth:sync'
const INFLIGHT_SUPPRESSION_WINDOW_MS = 5000
const AUTH_BC_FALLBACK_KEY = 'auth:sync:storage'
