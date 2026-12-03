import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const origin = 'https://bible.test'
const source = readFileSync(new URL('../public/sw-template.js', import.meta.url), 'utf8')
const key = (request) => new URL(typeof request === 'string' ? request : request.url, origin).href

function browser() {
  const storage = new Map()
  const state = { online: true, html: 'old shell', httpCachedHtml: 'old shell', fetches: [] }
  const fetch = async (request, init) => {
    const mode = init?.cache ?? request.cache ?? 'default'
    state.fetches.push({ url: key(request), mode })
    if (!state.online) throw new TypeError('offline')
    const path = new URL(key(request)).pathname
    return new Response(path === '/' ? (mode === 'default' ? state.httpCachedHtml : state.html) : 'asset')
  }
  const caches = {
    async open(name) {
      if (!storage.has(name)) storage.set(name, new Map())
      const entries = storage.get(name)
      return {
        async match(request) { return entries.get(key(request))?.clone() },
        async put(request, response) { entries.set(key(request), response.clone()) },
        async addAll(requests) {
          for (const request of requests) await this.put(request, await fetch(request))
        },
      }
    },
    async keys() { return [...storage.keys()] },
    async delete(name) { return storage.delete(name) },
    async match(request) {
      for (const entries of storage.values()) {
        if (entries.has(key(request))) return entries.get(key(request)).clone()
      }
    },
  }
  function worker(version) {
    const listeners = new Map()
    vm.runInNewContext(source.replace('__SW_BUILD_ID__', version), {
      self: {
        addEventListener(name, fn) { listeners.set(name, fn) },
        clients: { async claim() {} },
        location: { origin },
      },
      caches, fetch, Request, Response, URL, location: { origin }, console: { log() {} },
    })
    function event(name, request) {
      let result
      const capture = (promise) => { result = promise }
      listeners.get(name)({ request, waitUntil: capture, respondWith: capture })
      return result
    }
    return {
      install: () => event('install'),
      activate: () => event('activate'),
      request: (path, mode = 'navigate') => event('fetch', { url: key(path), method: 'GET', mode }),
    }
  }
  return { caches, state, worker }
}

test('an installed worker opens the new shell online even with a fresh old HTTP cache', async () => {
  const { state, worker } = browser()
  const installed = worker('old')
  await installed.install()
  await installed.activate()
  state.html = 'new shell'
  assert.equal(await (await installed.request('/')).text(), 'new shell')
})

test('upgrade precaches fresh HTML and preserves an already downloaded Bible offline', async () => {
  const { caches, state, worker } = browser()
  const oldWorker = worker('old')
  await oldWorker.install()
  await oldWorker.activate()
  await (await caches.open('scripture-bibles-v1')).put('/bibles/kjv.json', new Response('downloaded Bible'))
  state.html = 'new shell'
  const newWorker = worker('new')
  await newWorker.install()
  await newWorker.activate()
  assert.deepEqual(await caches.keys(), ['scripture-bibles-v1', 'scripture-static-new'])
  state.online = false
  assert.equal(await (await newWorker.request('/?opened=from-home-screen')).text(), 'new shell')
  assert.equal(await (await newWorker.request('/bibles/kjv.json', 'cors')).text(), 'downloaded Bible')
})
