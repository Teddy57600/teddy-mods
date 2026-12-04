import type { Register, ThemeSetArgs } from 'claude-code'

// Bulle pêche pour les messages de l'utilisateur, dans l'esprit de Codex.
// Les couleurs passent par les quatre noms de message de l'app : une valeur
// par mode, et le reste de l'interface garde les couleurs de l'app.
export const LOOK: ThemeSetArgs = {
  colors: {
    v: 1,
    label: 'Bulles pêche',
    inputs: {
      light: { 'bg-user-message': '#fae6db', 'text-user-message': '#5e4b41' },
      dark: { 'bg-user-message': '#3f2c23', 'text-user-message': '#f5e1d6' },
    },
  },
  style: {
    UserMessage: {
      backgroundColor: 'bg-user-message',
      color: 'text-user-message',
      radius: 20,
      paddingX: 18,
      paddingY: 12,
    },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      const set = await $.theme.set(LOOK)
      if (!set.isDrawn) $.ui.log(`bulles-messages : ${set.reason}`)
    } catch (error) {
      // Build sans `style` : au moins les couleurs de la bulle.
      $.ui.log(`bulles-messages : ${String(error)}`)
      await $.theme.set({ colors: LOOK.colors })
    }
    return next(e)
  })
}
