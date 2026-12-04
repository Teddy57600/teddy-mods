import type { Register, ThemeSetArgs } from 'claude-code'

// Bulle pêche pour les messages de l'utilisateur, dans l'esprit de Codex,
// avec une queue de bande dessinée en bas à gauche.
// Les couleurs passent par les quatre noms de message de l'app : une valeur
// par mode, et le reste de l'interface garde les couleurs de l'app.

const COLORS: ThemeSetArgs['colors'] = {
  v: 1,
  label: 'Bulles pêche',
  inputs: {
    light: { 'bg-user-message': '#fae6db', 'text-user-message': '#5e4b41' },
    dark: { 'bg-user-message': '#3f2c23', 'text-user-message': '#f5e1d6' },
  },
}

// Bulle simple : sert aussi de repli si le dessin de la queue est refusé.
const COULEURS = { backgroundColor: 'bg-user-message', color: 'text-user-message' } as const
const BULLE = { ...COULEURS, radius: 20, paddingX: 18, paddingY: 12 } as const

// Dessin découpé en neuf (80 × 80 points) : les coins sont dessinés une fois,
// les bords et le milieu s'étirent. Le corps est un rectangle arrondi de
// 80 × 64, la queue dépasse de 16 points sous le coin bas gauche, dans la
// tranche du bas (36 = arrondi 20 + queue 16).
export const CORPS = 'M20 0H60A20 20 0 0 1 80 20V44A20 20 0 0 1 60 64H20A20 20 0 0 1 0 44V20A20 20 0 0 1 20 0Z'
export const QUEUE = 'M6 56C8 66 6 72 1 79C11 78 19 72 24 62Z'
export const DECOUPE = [24, 24, 36, 24] as const

const AVEC_QUEUE = {
  ...COULEURS,
  paddingX: 18,
  paddingTop: 12,
  paddingBottom: 12 + 16,
  fill: {
    vector: {
      viewBox: 80,
      slice: DECOUPE,
      color: 'bg-user-message',
      // Deux chemins séparés : dans un seul, la règle pair-impair trouerait
      // la partie où la queue recouvre le corps.
      paths: [CORPS, QUEUE],
    },
  },
} as const

// Du plus complet au plus simple : un build qui refuse une partie du style
// garde ce qu'il sait dessiner.
export const LOOKS: readonly ThemeSetArgs[] = [
  { colors: COLORS, style: { UserMessage: AVEC_QUEUE } },
  { colors: COLORS, style: { UserMessage: BULLE } },
  { colors: COLORS },
]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const look of LOOKS) {
      try {
        const set = await $.theme.set(look)
        if (!set.isDrawn) $.ui.log(`bulles-messages : ${set.reason}`)
        break
      } catch (error) {
        $.ui.log(`bulles-messages : ${String(error)}`)
      }
    }
    return next(e)
  })
}
