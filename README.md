# Braille Universal

Aplicación **universal** para aprender braille en español (Estándar Braille Español — ONCE / CONADIS, grado 1)
en **Android, iOS, Web/PWA y escritorio (Windows, macOS, Linux)** con un único código.

- Expo SDK 58 + Expo Router + TypeScript (compatible con **Expo Go**).
- Web estática + PWA instalable y offline (Vercel + dominio en Hostinger).
- Escritorio nativo con **Tauri v2** (instaladores `.msi`/`.exe`, `.dmg`, `.AppImage`/`.deb` gratis vía GitHub Actions).
- Supabase: lista blanca de usuarios, RLS, cuotas diarias, progreso sincronizado y Storage.
- Accesibilidad WCAG 2.2 AA: TalkBack, VoiceOver, NVDA y JAWS; alto contraste claro/oscuro; foco visible; teclado completo.

## Módulos

| Módulo | Qué incluye |
| --- | --- |
| Splash | Los 6 puntos se iluminan en secuencia; verifica la sesión. |
| Onboarding (3 pasos, omitible) | Cajetín explicado; perfil y dispositivo (táctil / teclado PC con tutorial F-D-S / J-K-L); permisos. |
| Login con lista blanca | Correo + contraseña, crear cuenta y enlace mágico. Solo correos activos en `authorized_users`. |
| Ruta de aprendizaje | 5 mundos y 21 niveles: A-J, alfabeto completo + Ñ + tildes + letras en espejo, números y signos, palabras, frases. Modos lectura (teclas 1-4) y escritura (cajetín táctil + Perkins). |
| Reto contrarreloj | 60 s, lectura o escritura, racha y medallas. |
| Traductor | Texto ↔ Braille en tiempo real, Unicode + cajetines, voz, copiar, exportar `.brf`/`.txt`, guardar en Storage. |
| Diccionario | Fichas filtrables (letras, tildes y Ñ, números, puntuación) con voz y descripción de puntos; práctica rápida offline. |
| Perfil | Progreso sincronizado, medallas, medidor de cuota, instalación PWA y descarga de escritorio. |
| Ajustes | Alto contraste claro/oscuro, celda normal/grande, voz automática, vibración, teclado Perkins, modo regleta (espejo). |
| Administración | Autorizar/revocar correos, activar/desactivar, rol y límite diario (solo `admin`). |
| Privacidad | `/privacidad` pública (también desde el login y desde Ajustes). |

### Teclado Perkins (PC)

`F`=1 · `D`=2 · `S`=3 · `J`=4 · `K`=5 · `L`=6 — pulsa las teclas a la vez y suéltalas para escribir una celda.
`Espacio` = espacio, `Retroceso` = borrar, `Enter` = comprobar. En lectura, `1`-`4` eligen la opción.

## Estructura

```
src/
  app/                 Rutas (Expo Router)
    index.tsx          Splash
    onboarding.tsx, login.tsx, privacidad.tsx, +html.tsx
    (app)/             Zona protegida: learn, lesson, challenge, translator, dictionary, profile, settings, admin
  components/          BrailleCell, BrailleWriter, AppShell (bottom tabs / sidebar), QuotaMeter, ui
  context/             Settings, Auth (lista blanca), Quota, Progress
  data/curriculum.ts   Mundos, niveles y generador de ejercicios
  hooks/usePerkins.ts  Teclado Perkins F-D-S-J-K-L
  lib/                 supabase, kv (offline), feedback (voz/vibración/aria-live), quota, files (.brf), openExternal
  utils/brailleEngine.ts (+ .test.ts)   Motor braille ONCE + exportación BRF
supabase/schema.sql    Tablas, RLS, triggers, funciones de cuota, bucket de Storage
supabase/tests/        Pruebas SQL de RLS y cuotas en Postgres local
src-tauri/             App de escritorio (Tauri v2)
public/                manifest.json, sw.js, íconos PWA
e2e/verify.mjs         Verificación Playwright (390x844 y 1440x900) + axe-core
.github/workflows/build-desktop.yml
vercel.json
```

## 1. Puesta en marcha local

```bash
npm install
cp .env.example .env   # completa las claves de Supabase
npm start              # Expo: QR para Expo Go, "w" para web
```

Sin `.env`, la app funciona en **modo demostración** local (sin lista blanca ni sincronización) para probarla.

## 2. Supabase

1. Crea un proyecto gratuito en <https://supabase.com>.
2. Abre **SQL Editor → New query**, pega `supabase/schema.sql` y ejecútalo (es idempotente).
3. Crea tu usuario administrador (cambia el correo):
   ```sql
   insert into public.authorized_users (email, full_name, role, daily_limit)
   values ('tu-correo@ejemplo.com', 'Tu nombre', 'admin', 9999)
   on conflict (email) do update set role = 'admin', is_active = true;
   ```
4. **Authentication → URL Configuration**: en *Site URL* pon tu dominio (`https://tudominio.com`) y añade en
   *Redirect URLs* `https://tudominio.com/**` y `http://localhost:8081/**` (enlace mágico).
5. **Project Settings → API**: copia `Project URL` y la clave `anon public` a `.env`.

Cuotas: con `daily_limit = 15` → 15 traducciones, 10 lecciones, 10 retos y 5 archivos al día (tabla `quota_rules`,
editable). Los `admin` no tienen límite. El día se cuenta en hora de Lima (UTC-5).

## 3. Probar en Expo Go (Android / iOS)

```bash
npx expo start
```

Escanea el QR con la app **Expo Go** (Android) o con la cámara (iOS). Si el teléfono no está en la misma red:

```bash
npx expo start --tunnel
```

## 4. Publicar la web en Vercel con tu dominio de Hostinger

1. Sube el proyecto a un repositorio de GitHub.
2. En <https://vercel.com/new> importa el repositorio. `vercel.json` ya define el build
   (`npx expo export --platform web`) y la carpeta `dist`.
3. En **Settings → Environment Variables** añade `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
   `EXPO_PUBLIC_PRIVACY_OWNER`, `EXPO_PUBLIC_PRIVACY_EMAIL` y `EXPO_PUBLIC_DESKTOP_DOWNLOAD_URL`. Vuelve a desplegar.
4. En **Settings → Domains** añade `tudominio.com` y `www.tudominio.com`. Vercel te mostrará los registros exactos.
5. En **Hostinger → Dominios → DNS / Nameservers** crea los registros que indica Vercel (normalmente un registro
   `A` para `@` hacia la IP de Vercel y un `CNAME` para `www` hacia el destino `vercel-dns`). Elimina otros registros
   `A`/`CNAME` antiguos de `@` y `www`. La propagación puede tardar hasta 24-48 h; Vercel emite el HTTPS solo.
6. La política de privacidad queda pública en `https://tudominio.com/privacidad`.

## 5. Instaladores de escritorio (GitHub Releases)

1. En GitHub → **Settings → Secrets and variables → Actions**: crea los *secrets* `EXPO_PUBLIC_SUPABASE_URL` y
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`, y las *variables* `EXPO_PUBLIC_PRIVACY_OWNER` y `EXPO_PUBLIC_PRIVACY_EMAIL`.
2. Sube una versión (debe coincidir con `version` de `src-tauri/tauri.conf.json`):
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. El workflow **Build Desktop** compila en Windows, macOS (Apple Silicon e Intel) y Linux y crea un *release* en
   borrador con los instaladores. Revísalo en **Releases** y pulsa *Publish*.
4. Descarga: `https://github.com/TU-USUARIO/TU-REPO/releases/latest`.

> Los instaladores no están firmados: Windows SmartScreen y macOS Gatekeeper mostrarán un aviso la primera vez
> (en macOS: clic derecho → Abrir). La firma de código requiere certificados de pago.

Compilar localmente: `npm run desktop:build` (en Linux requiere `libwebkit2gtk-4.1-dev librsvg2-dev patchelf`).

## 6. Verificación

```bash
npm run typecheck          # TypeScript
npx eslint .               # Lint
npm test                   # Motor braille (63 pruebas)
npx expo-doctor            # Configuración Expo
npm run build:web && npx serve dist -l 4173   # en otra terminal:
node e2e/verify.mjs        # Playwright móvil + PC, teclado Perkins y axe-core WCAG 2.2 AA
```

Pruebas SQL en un Postgres local: `supabase/tests/` (simulan `auth`/`storage` de Supabase).
