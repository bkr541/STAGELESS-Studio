'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { installCloseGuard } = require('./closeGuard.cjs')

function setup() {
  const app = new EventEmitter(), window = new EventEmitter(), ipcMain = new EventEmitter(), contents = new EventEmitter()
  const sent = [], calls = []
  contents.send = channel => sent.push(channel)
  Object.assign(window, { webContents: contents, isMinimized: () => false, restore: () => {}, focus: () => {}, close: () => calls.push('close') })
  app.quit = () => calls.push('quit')
  installCloseGuard({ app, window, ipcMain, onQuitCancelled: () => calls.push('quit-cancelled') })
  const proceed = (sender = contents) => ipcMain.emit('drmvyz:app-close:proceed', { sender })
  return { app, window, contents, sent, calls, proceed }
}

test('a held window close is reported to the page, and closes once the page says so', () => {
  const { window, contents, sent, calls, proceed } = setup()
  window.emit('close')
  contents.emit('will-prevent-unload', {})
  assert.deepEqual(sent, ['drmvyz:app-close:blocked'])
  assert.deepEqual(calls, [])
  proceed()
  proceed()
  assert.deepEqual(calls, ['close'])
})

test('a held quit finishes as a quit', () => {
  const { app, window, contents, calls, proceed } = setup()
  app.emit('before-quit')
  window.emit('close')
  contents.emit('will-prevent-unload', {})
  proceed()
  assert.deepEqual(calls, ['quit-cancelled', 'quit'])
})

test('a blocked reload asks nothing, and another sender cannot close the window', () => {
  const { window, contents, sent, calls, proceed } = setup()
  contents.emit('will-prevent-unload', {})
  assert.deepEqual(sent, [])
  window.emit('close')
  contents.emit('will-prevent-unload', {})
  proceed({})
  assert.deepEqual(calls, [])
})
