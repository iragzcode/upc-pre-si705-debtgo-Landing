import {
  DEBTGO_CONFIG,
  buildAppUrl,
  getActiveEnvironment,
  getActiveTheme,
  getExplicitEnvironmentPreference,
  getFrontendBaseUrl,
  isLocalHostname,
  probeEndpointStatus,
  setActiveEnvironment,
  setActiveTheme,
} from './config.js';

let currentUsdToPen = 3.752;
let currentEnv = 'prod';

function formatSoles(amount) {
  return `S/ ${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatUsd(solesAmount) {
  const usd = solesAmount / (currentUsdToPen || 3.752);
  return `≈ USD ${usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Actualiza todos los enlaces `[data-app-route]` y el enlace del simulador
 * con el entorno activo y `?theme=dark|light`.
 */
function wireAllAppLinks() {
  document.querySelectorAll('[data-app-route]').forEach((el) => {
    const routeKey = el.getAttribute('data-app-route');
    if (!routeKey) return;
    el.setAttribute('href', buildAppUrl(routeKey, currentEnv));
  });

  updateSimulatorLink();

  const label = currentEnv === 'local' ? 'Local' : 'Prod';
  const fullLabel = currentEnv === 'local' ? 'Local (localhost:4200)' : 'Producción (Vercel)';
  const baseUrl = getFrontendBaseUrl(currentEnv);

  const envBadge = document.getElementById('env-badge-text');
  const mobileStatus = document.getElementById('mobile-status-text');
  const footerLabel = document.getElementById('footer-env-label');

  if (envBadge) envBadge.textContent = label;
  if (mobileStatus) mobileStatus.textContent = `Frontend (${label}): ${baseUrl.replace(/^https?:\/\//, '')}`;
  if (footerLabel) footerLabel.textContent = `Entorno: ${fullLabel}`;
}

async function updatePlatformStatus() {
  const dot = document.getElementById('status-dot');
  const label = document.getElementById('status-label');
  const wrap = document.getElementById('platform-status');
  if (!dot || !label || !wrap) return;

  dot.classList.remove('is-online', 'is-offline');
  label.textContent = currentEnv === 'local' ? 'Conectando Local...' : 'Verificando Prod...';

  const target = getFrontendBaseUrl(currentEnv);
  const status = await probeEndpointStatus(target, 3500);

  if (status === 'online') {
    dot.classList.add('is-online');
    label.textContent = currentEnv === 'local' ? 'App Local activa' : 'App en línea';
    wrap.title = `Frontend Angular accesible en ${target}`;
  } else {
    dot.classList.add('is-offline');
    label.textContent = currentEnv === 'local' ? 'Local en espera' : 'App en reposo';
    wrap.title = `Sin respuesta inmediata en ${target}`;
  }
}

async function initEnvironmentSwitcher() {
  currentEnv = getActiveEnvironment();
  const explicitEnv = getExplicitEnvironmentPreference();

  if (!explicitEnv && isLocalHostname() && currentEnv === 'local') {
    currentEnv = 'prod';
    wireAllAppLinks();
    const localUp = await probeEndpointStatus(DEBTGO_CONFIG.FRONTEND_LOCAL_URL, 1400);
    if (localUp === 'online') {
      currentEnv = 'local';
    }
  }

  wireAllAppLinks();
  void updatePlatformStatus();

  const toggleEnv = () => {
    currentEnv = currentEnv === 'local' ? 'prod' : 'local';
    setActiveEnvironment(currentEnv);
    wireAllAppLinks();
    void updatePlatformStatus();
  };

  document.getElementById('env-toggle-btn')?.addEventListener('click', toggleEnv);
  document.getElementById('mobile-env-toggle')?.addEventListener('click', toggleEnv);
  document.getElementById('footer-env-toggle')?.addEventListener('click', toggleEnv);
}

/**
 * Sincroniza el modo Claro/Oscuro con `data-theme`, `localStorage('debtgo_theme')`
 * y los enlaces hacia Angular (`?theme=dark|light`).
 */
function initThemeToggle() {
  const initialTheme = getActiveTheme();
  setActiveTheme(initialTheme);

  const updateAria = (theme) => {
    const label = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    document.getElementById('theme-toggle')?.setAttribute('aria-label', label);
    document.getElementById('mobile-theme-toggle')?.setAttribute('aria-label', label);
  };

  updateAria(initialTheme);

  const toggleTheme = () => {
    const next = getActiveTheme() === 'dark' ? 'light' : 'dark';
    setActiveTheme(next);
    updateAria(next);
    wireAllAppLinks();
  };

  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('mobile-theme-toggle')?.addEventListener('click', toggleTheme);
}

/**
 * Consume las 2 APIs externas reales usadas por el Frontend Angular:
 * 1) ExchangeRate-API (USD -> PEN)
 * 2) Nager.Date (Feriados bancarios de Perú)
 */
async function loadExternalApis() {
  const fxController = new AbortController();
  const fxTimer = window.setTimeout(() => fxController.abort(), 3500);

  try {
    const res = await fetch(DEBTGO_CONFIG.EXCHANGE_RATE_API_URL, { signal: fxController.signal });
    if (res.ok) {
      const data = await res.json();
      const rate = data?.rates?.PEN;
      if (typeof rate === 'number' && Number.isFinite(rate)) {
        currentUsdToPen = rate;
        const heroFx = document.getElementById('hero-fx-rate');
        const bentoFx = document.getElementById('bento-fx-rate');
        const debtUsd = document.getElementById('dash-debt-usd');
        const spentUsd = document.getElementById('dash-spent-usd');

        if (heroFx) heroFx.textContent = `1 USD = S/ ${rate.toFixed(3)}`;
        if (bentoFx) bentoFx.textContent = `USD → PEN: S/ ${rate.toFixed(3)}`;
        if (debtUsd) debtUsd.textContent = formatUsd(12450);
        if (spentUsd) spentUsd.textContent = formatUsd(1890);
        recalculateSimulator();
      }
    }
  } catch {
    // Mantiene tipo de cambio referencial
  } finally {
    window.clearTimeout(fxTimer);
  }

  const holidayController = new AbortController();
  const holidayTimer = window.setTimeout(() => holidayController.abort(), 3500);
  const year = new Date().getFullYear();

  try {
    const res = await fetch(`${DEBTGO_CONFIG.PERU_HOLIDAYS_API_URL}/${year}/PE`, {
      signal: holidayController.signal,
    });
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        const today = new Date().toISOString().slice(0, 10);
        const next = list.find((h) => h.date >= today) || list[0];
        const heroHol = document.getElementById('hero-holiday-label');
        const bentoHol = document.getElementById('bento-holiday');
        if (next) {
          if (heroHol) heroHol.textContent = `${next.date} · ${next.localName}`;
          if (bentoHol) bentoHol.textContent = `${next.date} (${next.localName})`;
        }
      }
    }
  } catch {
    const heroHol = document.getElementById('hero-holiday-label');
    const bentoHol = document.getElementById('bento-holiday');
    if (heroHol) heroHol.textContent = 'Calendario PE';
    if (bentoHol) bentoHol.textContent = 'Referencial PE';
  } finally {
    window.clearTimeout(holidayTimer);
  }
}

function initTabGroup(containerSelector) {
  const tabList = document.querySelector(containerSelector);
  if (!tabList) return;

  const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
  const panels = tabs
    .map((t) => document.getElementById(t.getAttribute('aria-controls') || ''))
    .filter(Boolean);

  const selectTab = (target, focus = false) => {
    tabs.forEach((tab, idx) => {
      const active = tab === target;
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
      tab.classList.toggle('is-active', active);
      if (panels[idx]) panels[idx].hidden = !active;
    });
    if (focus) target.focus();
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        selectTab(tabs[nextIdx], true);
      }
    });
  });
}

function updateSimulatorLink() {
  const saveCta = document.getElementById('sim-save-cta');
  const amount = document.getElementById('sim-amount')?.value;
  const tea = document.getElementById('sim-rate')?.value;
  const abono = document.getElementById('sim-extra')?.value;
  if (!saveCta || !amount || !tea || !abono) return;

  saveCta.setAttribute('href', buildAppUrl('register', currentEnv, { monto: amount, tea, abono }));
}

function recalculateSimulator() {
  const amountEl = document.getElementById('sim-amount');
  const rateEl = document.getElementById('sim-rate');
  const extraEl = document.getElementById('sim-extra');
  if (!amountEl || !rateEl || !extraEl) return;

  const principal = Number(amountEl.value);
  const annualRate = Number(rateEl.value);
  const extraMonthly = Number(extraEl.value);
  const baseMonths = 24;

  const amountOut = document.getElementById('sim-amount-out');
  const rateOut = document.getElementById('sim-rate-out');
  const extraOut = document.getElementById('sim-extra-out');
  if (amountOut) amountOut.textContent = `S/ ${principal.toLocaleString('en-US')}`;
  if (rateOut) rateOut.textContent = `${annualRate}%`;
  if (extraOut) extraOut.textContent = `S/ ${extraMonthly.toLocaleString('en-US')}`;

  const r = annualRate / 100 / 12;
  const factor = Math.pow(1 + r, baseMonths);
  const baseCuota = r === 0 ? principal / baseMonths : (principal * (r * factor)) / (factor - 1);
  const baseInterest = Math.max(0, baseCuota * baseMonths - principal);

  let balance = principal;
  let extraInterest = 0;
  let actualMonths = 0;

  while (balance > 0.01 && actualMonths < baseMonths * 2) {
    actualMonths += 1;
    const interest = balance * r;
    extraInterest += interest;
    const principalPaid = baseCuota + extraMonthly - interest;
    balance = principalPaid >= balance ? 0 : balance - principalPaid;
  }

  const savedSoles = Math.max(0, baseInterest - extraInterest);
  const monthsSaved = Math.max(0, baseMonths - actualMonths);
  const extraRatio = baseInterest > 0 ? Math.max(8, Math.round((extraInterest / baseInterest) * 100)) : 100;

  const cuotaRes = document.getElementById('sim-cuota-res');
  const ahorroRes = document.getElementById('sim-ahorro-res');
  const ahorroUsd = document.getElementById('sim-ahorro-usd');
  const plazoRes = document.getElementById('sim-plazo-res');
  const nuevoPlazo = document.getElementById('sim-nuevo-plazo');
  const intBase = document.getElementById('sim-int-base');
  const intExtra = document.getElementById('sim-int-extra');
  const intBar = document.getElementById('sim-int-extra-bar');

  if (cuotaRes) cuotaRes.textContent = formatSoles(baseCuota);
  if (ahorroRes) ahorroRes.textContent = formatSoles(savedSoles);
  if (ahorroUsd) ahorroUsd.textContent = formatUsd(savedSoles);
  if (plazoRes) {
    plazoRes.textContent =
      monthsSaved > 0 ? `${monthsSaved} ${monthsSaved === 1 ? 'mes' : 'meses'} menos` : 'Sin reducción';
  }
  if (nuevoPlazo) nuevoPlazo.textContent = `Liquidación en ${actualMonths} meses`;
  if (intBase) intBase.textContent = formatSoles(baseInterest);
  if (intExtra) intExtra.textContent = formatSoles(extraInterest);
  if (intBar) intBar.style.width = `${extraRatio}%`;

  updateSimulatorLink();
}

function initMiniSimulator() {
  const inputs = ['sim-amount', 'sim-rate', 'sim-extra']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!inputs.length) return;
  inputs.forEach((input) => input.addEventListener('input', recalculateSimulator));
  recalculateSimulator();
}

function initMobileMenu() {
  const toggleBtn = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (!toggleBtn || !drawer) return;

  const setOpen = (open) => {
    toggleBtn.setAttribute('aria-expanded', String(open));
    drawer.hidden = !open;
  };

  toggleBtn.addEventListener('click', () => {
    const open = toggleBtn.getAttribute('aria-expanded') === 'true';
    setOpen(!open);
  });

  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggleBtn.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 960 && !drawer.hidden) setOpen(false);
  });
}

function initVideoShowcase() {
  const videoId = (DEBTGO_CONFIG.YOUTUBE_VIDEO_ID || '').trim();
  const container = document.getElementById('video-embed-box');
  if (!container || !videoId) return;

  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`;
  iframe.title = 'About-the-Product Intro Video — DebtGo';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
  iframe.allowFullscreen = true;
  iframe.loading = 'lazy';

  container.innerHTML = '';
  container.appendChild(iframe);
}

function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const fields = {
    name: document.getElementById('contact-name'),
    email: document.getElementById('contact-email'),
    topic: document.getElementById('contact-topic'),
    message: document.getElementById('contact-message'),
    terms: document.getElementById('contact-terms'),
  };

  const errors = {
    name: document.getElementById('error-name'),
    email: document.getElementById('error-email'),
    topic: document.getElementById('error-topic'),
    message: document.getElementById('error-message'),
    terms: document.getElementById('error-terms'),
  };

  const feedback = document.getElementById('contact-feedback');
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const setErr = (key, msg) => {
    if (errors[key]) errors[key].textContent = msg;
    if (fields[key]) {
      if (msg) fields[key].setAttribute('aria-invalid', 'true');
      else fields[key].removeAttribute('aria-invalid');
    }
  };

  const validate = () => {
    let ok = true;
    if ((fields.name?.value.trim() || '').length < 3) {
      setErr('name', 'Ingresa tu nombre completo (mínimo 3 caracteres).');
      ok = false;
    } else setErr('name', '');

    if (!emailRegex.test(fields.email?.value.trim() || '')) {
      setErr('email', 'Ingresa un correo electrónico válido.');
      ok = false;
    } else setErr('email', '');

    if (!fields.topic?.value) {
      setErr('topic', 'Selecciona un motivo.');
      ok = false;
    } else setErr('topic', '');

    if ((fields.message?.value.trim() || '').length < 10) {
      setErr('message', 'Escribe al menos 10 caracteres.');
      ok = false;
    } else setErr('message', '');

    if (!fields.terms?.checked) {
      setErr('terms', 'Acepta los Términos y Política de Privacidad.');
      ok = false;
    } else setErr('terms', '');

    return ok;
  };

  Object.keys(fields).forEach((key) => {
    const evt = key === 'topic' || key === 'terms' ? 'change' : 'input';
    fields[key]?.addEventListener(evt, () => {
      if (fields[key]?.getAttribute('aria-invalid') === 'true') validate();
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!feedback) return;

    feedback.hidden = true;
    feedback.classList.remove('is-success', 'is-error');

    if (!validate()) {
      feedback.hidden = false;
      feedback.classList.add('is-error');
      feedback.textContent = 'Corrige los campos marcados antes de enviar.';
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const name = fields.name?.value.trim() || 'usuario';
    feedback.hidden = false;
    feedback.classList.add('is-success');
    feedback.textContent = `¡Gracias, ${name}! Tu mensaje fue recibido. Responderemos desde contacto@debtgo.pe.`;
    form.reset();
    Object.keys(errors).forEach((k) => setErr(k, ''));
  });
}

function initLegalModal() {
  const backdrop = document.getElementById('legal-modal-backdrop');
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  const closeBtn = document.getElementById('legal-modal-close');
  const acceptBtn = document.getElementById('legal-modal-accept');
  if (!backdrop || !modal || !titleEl || !bodyEl) return;

  const LEGAL_DOCS = {
    terms: {
      title: 'Términos y Condiciones de Servicio — DebtGo',
      html: `
        <p><strong>1. Naturaleza educativa y orientativa:</strong> DebtGo (desarrollado por el equipo <strong>Luxus</strong> en el curso SI705 de la UPC) es una herramienta educativa y de organización financiera personal. Los cálculos de cuotas bajo Sistema Francés, simulaciones y planes de pago priorizados son referenciales y no sustituyen asesoría financiera profesional ni constituyen una oferta formal de crédito.</p>
        <p><strong>2. Responsabilidad del usuario:</strong> El usuario es responsable de ingresar información veraz, mantener la confidencialidad de sus credenciales y contrastar sus condiciones contractuales directamente con su entidad financiera.</p>
        <p><strong>3. Ética y transparencia:</strong> El desarrollo de DebtGo sigue el Código de Ética de Ingeniería de Software (ACM/IEEE) y del Colegio de Ingenieros del Perú (CIP).</p>
        <p><strong>4. Fuentes externas:</strong> Las referencias de tipo de cambio (<em>ExchangeRate-API</em>) y feriados nacionales en Perú (<em>Nager.Date</em>) dependen de servicios externos y cuentan con valores de respaldo ante indisponibilidades temporales.</p>
      `,
    },
    privacy: {
      title: 'Política de Privacidad y Protección de Datos — DebtGo',
      html: `
        <p><strong>1. Finalidad exclusiva:</strong> Los datos personales y financieros registrados por el usuario se utilizan únicamente para gestionar sus presupuestos, deudas, alertas preventivas y reportes analíticos dentro de la plataforma.</p>
        <p><strong>2. Seguridad de credenciales:</strong> Las contraseñas se almacenan cifradas mediante algoritmos hash robustos (BCrypt) y las sesiones operan mediante tokens JWT stateless con verificación de propiedad por usuario autenticado.</p>
        <p><strong>3. No comercialización de datos:</strong> DebtGo no vende, alquila ni comparte información financiera personal con terceros con fines publicitarios.</p>
      `,
    },
  };

  let lastTrigger = null;

  const openModal = (kind, trigger) => {
    const doc = LEGAL_DOCS[kind] || LEGAL_DOCS.terms;
    lastTrigger = trigger instanceof HTMLElement ? trigger : null;
    titleEl.textContent = doc.title;
    bodyEl.innerHTML = doc.html;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => (closeBtn || modal).focus(), 10);
  };

  const closeModal = () => {
    backdrop.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  };

  document.querySelectorAll('[data-open-legal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openModal(btn.getAttribute('data-open-legal') || 'terms', btn);
    });
  });

  closeBtn?.addEventListener('click', closeModal);
  acceptBtn?.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (backdrop.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(
        modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter((el) => !el.hasAttribute('disabled'));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

function initScrollReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!items.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  items.forEach((el) => observer.observe(el));
}

function bootstrap() {
  initThemeToggle();
  void initEnvironmentSwitcher();
  initMobileMenu();
  initTabGroup('.dash-tabs');
  initTabGroup('.demo-tablist');
  initMiniSimulator();
  initVideoShowcase();
  initContactForm();
  initLegalModal();
  initScrollReveal();
  void loadExternalApis();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
