# DebtGo — Landing Page Oficial (Dark-First Fintech)

Landing Page oficial del producto **DebtGo** (Startup **Luxus**), diseñada para el curso **1ASI0705 / SI705 — Arquitectura de Aplicaciones Web (UPC)** con estética Fintech ejecutiva (**Dark-First + Modo Claro sincronizado**), **HTML5 semántico + CSS3 moderno (Bento Grid) + JavaScript ES6 modular**, sin `node_modules`.

---

## Estructura de Archivos

```text
upc-pre-si705-debtgo-Landing/
├── index.html      # Estructura semántica, Hero interactivo, Bento Grid, Simulador Vivo y Modal Legal
├── styles.css      # Sistema visual Dark-First (#090D16 / #0F172A) + Light Mode (#F8FAFC / #FFFFFF)
├── config.js       # Conexión centralizada hacia Frontend Angular, Backend API y tema (`?theme=`)
├── app.js          # Lógica ES6: simulador francés, APIs en vivo (PEN/USD y feriados PE), tabs y modal
└── README.md       # Documentación de arquitectura, configuración y despliegue
```

---

## Conexión Centralizada con el Frontend Angular (`config.js`)

Edita `FRONTEND_PROD_URL` en la primera constante de [`config.js`](./config.js) para apuntar al dominio público de Angular:

| Parámetro | Valor por defecto | Descripción |
|---|---|---|
| `FRONTEND_PROD_URL` | `https://upc-pre-si705-debtgo-frontend.vercel.app` | Frontend Angular en Vercel |
| `FRONTEND_LOCAL_URL` | `http://localhost:4200` | Frontend Angular local (`ng serve`) |
| `BACKEND_PROD_URL` | `https://upc-pre-si705-debtgo-backend.onrender.com/api/v1` | Backend Spring Boot en Render |
| `YOUTUBE_VIDEO_ID` | `'tQ4WK59P-Vw'` | ID de YouTube del video *About-the-Product* |

### Rutas integradas y sincronización de tema/parámetros
- `login` → `/auth/sign-in?theme=dark|light`
- `register` → `/auth/sign-up?theme=dark|light`
- `dashboard` → `/dashboard?theme=dark|light`
- `debts` → `/deudas?theme=dark|light`
- `simulator` → `/deudas/nueva?theme=dark|light`
- `strategies` → `/deudas/estrategias?theme=dark|light`
- `categories` → `/categorias?theme=dark|light`
- `expenses` → `/gastos?theme=dark|light`
- `alerts` → `/alertas?theme=dark|light`
- `reports` → `/reportes?theme=dark|light`
- `education` → `/recursos-educativos?theme=dark|light`
- **Mini-Simulador Vivo:** el botón **Guardar este plan en DebtGo** envía `/auth/sign-up?monto=...&tea=...&abono=...&theme=...`.

### Detección automática de entorno (`Local | Producción`)
- Si se abre desde `localhost` / `127.0.0.1`, prueba primero si `http://localhost:4200` está activo; si no responde, conmuta automáticamente a `FRONTEND_PROD_URL` para evitar errores de conexión.
- Puedes alternar manualmente entre **Local** y **Producción** desde el selector en el Navbar o en el Footer, o pasando `?env=local` / `?env=prod` en la URL.

---

## Ejecución Local y Despliegue

```bash
cd upc-pre-si705-debtgo-Landing
python -m http.server 5500
```

Abre `http://localhost:5500`. Para desplegar en producción (Vercel / Netlify / GitHub Pages / Firebase Hosting), publica directamente el contenido de `upc-pre-si705-debtgo-Landing/` sin paso de compilación.
