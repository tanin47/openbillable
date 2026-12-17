import * as Sentry from '@sentry/electron/renderer'
import { mount } from 'svelte'
import Index from './index.svelte'
import { loadTheme } from './theme'

Sentry.init()

document.documentElement.dataset.theme = loadTheme()

mount(Index, { target: document.getElementById('app')! })
