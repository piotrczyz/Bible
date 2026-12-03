import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

// Run against a local Next dev server on port 3412 with
// NEXT_PUBLIC_FIREBASE_API_KEY=sandbox-key and NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-bible-search.
// Install Playwright in a scratch directory (not in the app), then set PLAYWRIGHT_DIR to it.
const require = process.env.PLAYWRIGHT_DIR
  ? createRequire(resolve(process.env.PLAYWRIGHT_DIR, 'package.json'))
  : createRequire(import.meta.url)
const { chromium, webkit, devices } = require('playwright')

const base = `http://127.0.0.1:${process.env.SEARCH_TEST_PORT ?? '3412'}`
const query = 'Szukajcie a znajdziecie'
const results = [
  { bookId: 'mat', bookName: 'Matthew', chapter: 7, verse: 7, confidence: 90 },
  ...Array.from({ length: 18 }, (_, i) => ({ bookId: 'mat', bookName: 'Matthew', chapter: 7, verse: i + 8, confidence: [65, 40][i] ?? 80 })),
]
const isWebKit = process.argv.includes('--webkit')
const theme = process.argv.includes('--light') ? 'light' : 'dark'
const browser = await (isWebKit ? webkit.launch() : chromium.launch({ channel: 'chrome' }))
try {
  const context = await browser.newContext({ ...devices[isWebKit ? 'iPhone 13' : 'Pixel 7'], viewport: { width: 390, height: 660 }, colorScheme: theme, serviceWorkers: 'block' })
  await context.addInitScript(theme => localStorage.setItem('theme', theme), theme)
  let requests = 0
  let releaseSlowSearch
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === base) {
      if (url.pathname !== '/api/search') return route.continue()
      requests++
      const submitted = route.request().postDataJSON()
      if (submitted.query === 'Slow search') {
        await new Promise(resolve => { releaseSlowSearch = resolve })
        await route.fulfill({ json: { results } }).catch(() => {}) // The browser may already have canceled it.
        return
      }
      assert.deepEqual(submitted, { query })
      return route.fulfill({ json: { results } })
    }
    if (url.hostname === 'identitytoolkit.googleapis.com' && url.pathname.endsWith('/accounts:lookup')) {
      return route.fulfill({ json: { users: [{ localId: 'test-user', displayName: 'Test', email: 'test@example.invalid', emailVerified: true, providerUserInfo: [] }] }, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    return route.abort()
  })

  const guest = await context.newPage()
  await guest.goto(base)
  await guest.getByRole('button', { name: 'Search', exact: true }).click({ timeout: 15000 })
  await guest.getByRole('dialog').getByText('Sign in to continue').waitFor({ timeout: 10000 })
  await guest.getByRole('button', { name: 'Cancel' }).click()
  assert.equal(requests, 0, 'Guests can’t submit a search')
  const page = guest
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('dialog').getByText('Sign in to continue').waitFor()
  await page.evaluate(async () => {
    const dialogs = []
    window.searchModalHandoffs = dialogs
    new MutationObserver(() => {
      const search = document.querySelector('dialog:modal')
      if (!search || dialogs.length) return
      const rect = search.querySelector('input').getBoundingClientRect()
      dialogs.push({
        ariaHidden: Boolean(search.closest('[aria-hidden="true"]')),
        receivesPointer: search.contains(document.elementFromPoint(rect.x + 10, rect.y + 10)),
      })
    }).observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true })

    // Simulate Firebase observing a successful sign-in from another tab, without an account or a backend.
    const now = Math.floor(Date.now() / 1000)
    const accessToken = `${btoa('{}')}.${btoa(JSON.stringify({ exp: now + 3600, iat: now, sub: 'test-user' }))}.fixture`
    const user = {
      uid: 'test-user', displayName: 'Test', email: 'test@example.invalid', emailVerified: true,
      isAnonymous: false, providerData: [], apiKey: 'sandbox-key', appName: '[DEFAULT]',
      stsTokenManager: { accessToken, refreshToken: 'local-only', expirationTime: Date.now() + 3600000 },
    }
    await new Promise((resolve, reject) => {
      const open = indexedDB.open('firebaseLocalStorageDb', 1)
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('firebaseLocalStorage', 'readwrite')
        tx.objectStore('firebaseLocalStorage').put({ fbase_key: 'firebase:authUser:sandbox-key:[DEFAULT]', value: user })
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = () => reject(tx.error)
      }
    })
  })
  const trigger = page.getByRole('button', { name: 'Search', exact: true })
  const field = page.getByPlaceholder("Describe the verse you're looking for...")
  await field.waitFor({ timeout: 10000 })
  assert.deepEqual(await page.evaluate(() => window.searchModalHandoffs), [{ ariaHidden: false, receivesPointer: true }], 'Search must be accessible and clickable the moment it opens after sign-in')
  if (!isWebKit) {
    const cdp = await context.newCDPSession(page)
    for (const top of [0, 47]) {
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top } })
      assert.equal((await field.boundingBox()).y, top + 12, 'Search input needs 12px of breathing room below the safe area')
    }
  }
  const fieldAlpha = await field.evaluate(input => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = getComputedStyle(input).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    return ctx.getImageData(0, 0, 1, 1).data[3]
  })
  assert.equal(fieldAlpha, 255, 'Search input background must be opaque')
  await field.fill(query, { timeout: 8000 })
  await field.press('Enter')
  await page.getByRole('button', { name: /Matthew 7:7/ }).waitFor({ timeout: 8000 })
  const overlay = await page.evaluate(() => {
    const card = [...document.querySelectorAll('button')].find(button => button.textContent.includes('Matthew 7:7'))
    const layer = card.closest('dialog')
    const hit = document.elementFromPoint(innerWidth - 8, innerHeight - 8)
    return { modal: Boolean(layer?.matches(':modal')), coversBottom: Boolean(layer && layer.contains(hit)), cardBg: getComputedStyle(card).backgroundColor, pageBg: layer ? getComputedStyle(layer).backgroundColor : null }
  })
  assert.equal(overlay.modal, true, 'Search results must be in a viewport-level modal, not in the sticky header stacking context')
  assert.equal(overlay.coversBottom, true, 'The viewport bottom must not expose the book list')
  assert.notEqual(overlay.cardBg, overlay.pageBg, 'Cards and the page cannot use the same background')
  assert.equal(await page.getByRole('button', { name: 'Genesis', exact: true }).count(), 0, 'Book list is inaccessible while search is modal')
  // Sample the browser-composited colors so translucent badges are measured over the card.
  for (const confidence of [90, 65, 40]) {
    const ratio = await page.getByText(`${confidence}% match`, { exact: true }).first().evaluate(badge => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext('2d')
      const fill = color => { ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1) }
      const luminance = () => [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => {
        const channel = value / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
      fill(getComputedStyle(badge.closest('button')).backgroundColor)
      fill(getComputedStyle(badge).backgroundColor)
      const background = luminance()
      fill(getComputedStyle(badge).color)
      const foreground = luminance()
      return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05)
    })
    assert.ok(ratio >= 4.5, `${confidence}% badge text must reach 4.5:1 contrast, measured ${ratio.toFixed(2)}`)
  }
  if (process.env.SEARCH_SCREENSHOT) await page.screenshot({ path: process.env.SEARCH_SCREENSHOT })
  const oldY = (await field.boundingBox()).y
  await page.getByRole('button', { name: /Matthew 7:25/ }).scrollIntoViewIfNeeded()
  assert.ok(Math.abs((await field.boundingBox()).y - oldY) < 1, 'Scrolling results must not move the search field')
  assert.equal(await page.evaluate(() => window.scrollY), 0, 'Scrolling results must not scroll the page')
  await page.getByRole('button', { name: 'Close search' }).click()
  await page.getByRole('button', { name: 'Genesis', exact: true }).waitFor()
  assert.equal(await trigger.evaluate(el => el === document.activeElement), true, 'Cancel returns focus to search trigger')
  await trigger.click()
  await field.fill('Slow search')
  await Promise.all([page.waitForRequest(request => request.url().endsWith('/api/search')), field.press('Enter')])
  await page.getByRole('button', { name: 'Close search' }).click()
  await trigger.click()
  assert.equal(await field.isEnabled(), true, 'An unfinished previous search must not disable the reopened field')
  assert.equal(await field.inputValue(), '')
  assert.equal(typeof releaseSlowSearch, 'function', 'The delayed request reached the local fixture')
  releaseSlowSearch()
  await field.press('Escape')
  await page.getByRole('button', { name: 'Genesis', exact: true }).waitFor()
  await trigger.click()
  await field.fill(query)
  await field.press('Enter')
  await page.getByRole('button', { name: /Matthew 7:7/ }).click()
  await page.locator('#verse-7').waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'Matthew 7', exact: true }).waitFor()
  assert.equal(requests, 3)
  console.log(`${isWebKit ? 'WebKit' : 'Chromium'} (${theme}): sign-in handoff, coverage, contrast, scrolling, close/focus, canceled search, verse navigation passed`)
} finally {
  await browser.close()
}
