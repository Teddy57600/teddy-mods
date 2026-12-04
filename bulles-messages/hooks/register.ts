import type { Register, ThemeSetArgs, ThemeStyle } from 'claude-code'

// Conversation façon bande dessinée : tes messages dans une bulle pêche à
// queue en bas à gauche, les réponses de Claude dans une bulle crème à queue
// en bas à droite, une ombre douce sous chaque bulle et une trame de points
// d'imprimerie en fond.
// Les couleurs passent par les quatre noms de message de l'app : une valeur
// par mode, et le reste de l'interface garde les couleurs de l'app.

const COLORS: ThemeSetArgs['colors'] = {
  v: 1,
  label: 'Bulles pêche',
  inputs: {
    light: {
      'bg-user-message': '#fae6db', 'text-user-message': '#5e4b41',
      'bg-assistant-message': '#efebe3', 'text-assistant-message': '#3d3a33',
    },
    dark: {
      'bg-user-message': '#3f2c23', 'text-user-message': '#f5e1d6',
      'bg-assistant-message': '#33302b', 'text-assistant-message': '#ece8df',
    },
  },
}

type Qui = 'user' | 'assistant'
type Regle = NonNullable<ThemeStyle['UserMessage']>

const couleurs = (qui: Qui) =>
  ({ backgroundColor: `bg-${qui}-message`, color: `text-${qui}-message` }) as const

// Bulle simple : sert aussi de repli si le dessin de la queue est refusé.
const bulle = (qui: Qui): Regle => ({ ...couleurs(qui), radius: 20, paddingX: 18, paddingY: 12 })

// Dessin découpé en neuf (80 × 80 points) : les coins sont dessinés une fois,
// les bords et le milieu s'étirent. Le corps est un rectangle arrondi de
// 80 × 64, la queue dépasse de 16 points sous un coin du bas, dans la
// tranche du bas (36 = arrondi 20 + queue 16).
export const CORPS = 'M20 0H60A20 20 0 0 1 80 20V44A20 20 0 0 1 60 64H20A20 20 0 0 1 0 44V20A20 20 0 0 1 20 0Z'
export const QUEUE = 'M6 56C8 66 6 72 1 79C11 78 19 72 24 62Z'
// La même queue en miroir, sous le coin bas droit, pour Claude.
export const QUEUE_CLAUDE = 'M74 56C72 66 74 72 79 79C69 78 61 72 56 62Z'
export const DECOUPE = [24, 24, 36, 24] as const

// Ombre douce : elle suit le contour du dessin, queue comprise.
export const OMBRE = { y: 2, blur: 6, color: '#0004' } as const

const bulleAQueue = (qui: Qui, queue: string): Regle => ({
  ...couleurs(qui),
  paddingX: 18,
  paddingTop: 12,
  paddingBottom: 12 + 16,
  shadow: OMBRE,
  fill: {
    vector: {
      viewBox: 80,
      slice: DECOUPE,
      color: `bg-${qui}-message`,
      // Deux chemins séparés : dans un seul, la règle pair-impair trouerait
      // la partie où la queue recouvre le corps.
      paths: [CORPS, queue],
    },
  },
})

// Trame de points d'imprimerie, discrète : un carreau de 10 points répété,
// fond de la page puis un point couleur de bordure légère. Deux couleurs de
// l'app, qui suivent le mode clair ou sombre.
export const TRAME: ThemeSetArgs['backdrop'] = {
  vector: {
    viewBox: 10,
    size: [10, 10],
    repeat: true,
    paths: [
      { d: 'M0 0H10V10H0Z', color: 'surface-0' },
      { d: 'M3.8 5A1.2 1.2 0 1 0 6.2 5A1.2 1.2 0 1 0 3.8 5Z', color: 'border' },
    ],
  },
}

const BD: ThemeStyle = {
  UserMessage: bulleAQueue('user', QUEUE),
  AssistantMessage: bulleAQueue('assistant', QUEUE_CLAUDE),
}
const SIMPLE: ThemeStyle = { UserMessage: bulle('user'), AssistantMessage: bulle('assistant') }

// Du plus complet au plus simple : un build qui refuse une partie du look
// garde ce qu'il sait dessiner.
export const LOOKS: readonly ThemeSetArgs[] = [
  { colors: COLORS, backdrop: TRAME, style: BD },
  { colors: COLORS, style: BD },
  { colors: COLORS, style: SIMPLE },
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
