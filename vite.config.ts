import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/**
 * The version name shown to people, from the `version` in package.json (MAJOR.MINOR.0): a big update raises the major ("3.0.0" shows "v3"), a bug-fix
 * update raises the minor, which shows as hundredths ("2.1.0" shows "v2.01", "2.12.0" shows "v2.12").
 */
function appVersion(): string {
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version?: string }
  const [major = '0', minor = '0'] = (pkg.version ?? '0.0.0').split('.')
  return Number(minor) === 0 ? major : `${major}.${minor.padStart(2, '0')}`
}

/** A short id of the build shown in the profile, so "which version is on my phone?" has an answer: the commit Vercel builds, or the local one. */
function buildId(): string {
  const fromHost = process.env.VERCEL_GIT_COMMIT_SHA
  if (fromHost) return fromHost.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(buildId()), __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    react(),
    VitePWA({
      // 'prompt' (not 'autoUpdate') so a new deployed version never silently reloads the page
      // out from under a user mid-workout - UpdatePrompt.tsx asks first via the registered hook.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'MacroLift',
        short_name: 'MacroLift',
        description: 'כושר ותזונה אישית, בנוי בשבילך',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#09090b',
        background_color: '#09090b',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precaches the full app shell (JS/CSS/HTML/fonts) so the workout screens, rest
        // timer and stopwatch - none of which need the network to run - boot and work
        // fully offline, e.g. with no signal in a basement gym.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webp}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            // Exercise demo thumbnails and hero imagery - cached once seen, so they still
            // render offline on a later visit instead of leaving a broken-image gap.
            urlPattern: /^https:\/\/(img\.youtube\.com|images\.unsplash\.com)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'remote-images',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
})
