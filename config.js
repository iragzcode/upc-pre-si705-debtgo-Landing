/**
 * DebtGo Landing Page — Módulo de Conexión Centralizado (config.js)
 *
 * Edita `FRONTEND_PROD_URL` en la primera constante si cambia el dominio en Vercel.
 * Rutas verificadas en `upc-pre-si705-debtgo-frontend/src/app/app.routes.ts`.
 */

export const DEBTGO_CONFIG = Object.freeze({
  FRONTEND_PROD_URL: 'https://upc-pre-si705-debtgo-frontend.vercel.app',
  FRONTEND_LOCAL_URL: 'http://localhost:4200',
  BACKEND_PROD_URL: 'https://upc-pre-si705-debtgo-backend.onrender.com/api/v1',
  BACKEND_LOCAL_URL: 'http://localhost:8091/api/v1',

  GITHUB_FRONTEND_REPO: 'https://github.com/iragzcode/upc-pre-si705-debtgo-frontend',
  GITHUB_BACKEND_REPO: 'https://github.com/iragzcode/upc-pre-si705-debtgo-backend',
  SWAGGER_PROD_URL: 'https://upc-pre-si705-debtgo-backend.onrender.com/swagger-ui/index.html',

  // APIs externas públicas utilizadas también por el Frontend Angular
  EXCHANGE_RATE_API_URL: 'https://open.er-api.com/v6/latest/USD',
  PERU_HOLIDAYS_API_URL: 'https://date.nager.at/api/v3/PublicHolidays',

  // ID del video de YouTube "About-the-Product" (https://www.youtube.com/watch?v=tQ4WK59P-Vw)
  YOUTUBE_VIDEO_ID: 'tQ4WK59P-Vw',

  ROUTES: Object.freeze({
    login: '/auth/sign-in',
    register: '/auth/sign-up',
    dashboard: '/dashboard',
    debts: '/deudas',
    simulator: '/deudas/nueva',
    strategies: '/deudas/estrategias',
    categories: '/categorias',
    expenses: '/gastos',
    alerts: '/alertas',
    reports: '/reportes',
    education: '/recursos-educativos',
  }),
});

const ENV_STORAGE_KEY = 'debtgo_landing_env';
const THEME_STORAGE_KEY = 'debtgo_theme';

export function isLocalHostname() {
  const { hostname, protocol } = window.location;
  return (
    protocol === 'file:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  );
}

export function getExplicitEnvironmentPreference() {
  const params = new URLSearchParams(window.location.search);
  const queryEnv = params.get('env');
  if (queryEnv === 'prod' || queryEnv === 'local') {
    try {
      localStorage.setItem(ENV_STORAGE_KEY, queryEnv);
    } catch {
      // Ignora almacenamiento restringido
    }
    return queryEnv;
  }

  try {
    const saved = localStorage.getItem(ENV_STORAGE_KEY);
    if (saved === 'prod' || saved === 'local') return saved;
  } catch {
    // Ignora almacenamiento restringido
  }

  return null;
}

export function getActiveEnvironment() {
  const explicit = getExplicitEnvironmentPreference();
  if (explicit) return explicit;
  return isLocalHostname() ? 'local' : 'prod';
}

export function setActiveEnvironment(env) {
  if (env !== 'local' && env !== 'prod') return;
  try {
    localStorage.setItem(ENV_STORAGE_KEY, env);
  } catch {
    // Ignora almacenamiento restringido
  }
}

export function getActiveTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignora almacenamiento restringido
  }
  return 'dark';
}

export function setActiveTheme(theme) {
  if (theme !== 'light' && theme !== 'dark') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignora almacenamiento restringido
  }
}

export function getFrontendBaseUrl(env = getActiveEnvironment()) {
  const raw = env === 'local' ? DEBTGO_CONFIG.FRONTEND_LOCAL_URL : DEBTGO_CONFIG.FRONTEND_PROD_URL;
  return raw.replace(/\/+$/, '');
}

/**
 * Construye la URL completa hacia el Frontend Angular e incluye `?theme=dark|light`
 * más cualquier parámetro adicional (ej. `monto`, `tea`, `abono`).
 */
export function buildAppUrl(routeKeyOrPath, env = getActiveEnvironment(), extraParams = {}) {
  const base = getFrontendBaseUrl(env);
  const resolvedPath = DEBTGO_CONFIG.ROUTES[routeKeyOrPath] ?? routeKeyOrPath;
  const normalizedPath = resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`;
  const url = new URL(`${base}${normalizedPath}`);

  url.searchParams.set('theme', getActiveTheme());
  Object.entries(extraParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  return url.toString();
}

export async function probeEndpointStatus(targetUrl, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetch(targetUrl, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return 'online';
  } catch {
    return 'offline';
  } finally {
    window.clearTimeout(timer);
  }
}
