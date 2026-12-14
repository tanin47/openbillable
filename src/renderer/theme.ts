export const THEMES = [
  'sunset', 'light', 'dark', 'cupcake', 'bumblebee', 'emerald', 'corporate', 'synthwave', 'retro', 'cyberpunk', 'valentine',
  'halloween', 'garden', 'forest', 'aqua', 'lofi', 'pastel', 'fantasy', 'wireframe', 'black', 'luxury', 'dracula', 'cmyk',
  'autumn', 'business', 'acid', 'lemonade', 'night', 'coffee', 'winter', 'dim', 'nord', 'caramellatte', 'abyss', 'silk',
] as const

export type Theme = (typeof THEMES)[number]

const KEY = 'theme'

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    return THEMES.find((t) => t === saved) ?? 'sunset'
  } catch {
    return 'sunset'
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {}
}
