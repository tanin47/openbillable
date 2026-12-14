import { mount } from 'svelte'
import Index from './index.svelte'
import { loadTheme } from './theme'

document.documentElement.dataset.theme = loadTheme()

mount(Index, { target: document.getElementById('app')! })
