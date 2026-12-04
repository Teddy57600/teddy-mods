import type { Register, ThemeSetArgs, ThemeStyle } from 'claude-code'

// Conversation façon bande dessinée : tes messages dans une bulle pêche à
// queue en bas à gauche, les réponses de Claude dans une bulle crème à queue
// en bas à droite, un contour encre et une ombre douce sous chaque bulle et une trame de points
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
// les bords et le milieu s'étirent. Un seul contour par bulle : corps
// arrondi (rayon 19) et queue qui dépasse de 16 points sous un coin du bas,
// dans la tranche du bas (36 = arrondi 20 + queue 16). Le contour est en
// retrait d'un point du bord, pour que le trait d'encre ne soit pas rogné,
// et la queue reste dans le coin (x ≤ 24), qui ne s'étire pas.
export const CONTOUR =
  'M20 1H60A19 19 0 0 1 79 20V44A19 19 0 0 1 60 63H23' +
  'C19 70 12 76 1.5 78.5C6 72 7 66 6.6 57.4A19 19 0 0 1 1 44V20A19 19 0 0 1 20 1Z'
// Le même en miroir, queue sous le coin bas droit, pour Claude.
export const CONTOUR_CLAUDE =
  'M60 1H20A19 19 0 0 0 1 20V44A19 19 0 0 0 20 63H57' +
  'C61 70 68 76 78.5 78.5C74 72 73 66 73.4 57.4A19 19 0 0 0 79 44V20A19 19 0 0 0 60 1Z'
export const DECOUPE = [24, 24, 36, 24] as const

// Contour encre, façon BD : trait de 2 points (il ne grossit pas quand la
// bulle s'étire), couleur du texte de la bulle, qui suit le mode.
export const ENCRE = 2

// Ombre douce : elle suit le contour du dessin, queue comprise.
export const OMBRE = { y: 2, blur: 6, color: '#0004' } as const

const bulleAQueue = (qui: Qui, contour: string): Regle => ({
  ...couleurs(qui),
  paddingX: 18,
  paddingTop: 12,
  paddingBottom: 12 + 16,
  shadow: OMBRE,
  fill: {
    vector: {
      viewBox: 80,
      slice: DECOUPE,
      paths: [
        { d: contour, color: `bg-${qui}-message` },
        { d: contour, strokeWidth: ENCRE, color: `text-${qui}-message` },
      ],
    },
  },
})

// Trame de points d'imprimerie : un point de 2,6 points tous les 10 points,
// 13 % de noir en clair et 9 % de blanc en sombre, sur le fond de page de
// l'app (gray-20 / gray-900).
//
// Dessinée en scène (Backdrop) plutôt qu'en fond fixe : seule une scène
// règle le voile que l'app pose sur ses panneaux. Allégé (sans flou, 35 %),
// il laisse voir la trame sous la zone des bandes, au-dessus de la saisie.
export const SCENE = 'trame'
export const VOILE = { blur: 0, opacity: 0.35 } as const
export const TRAME_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">',
  '<style>.f{fill:#fcfcfb}.p{fill:rgba(0,0,0,0.13)}',
  '@media (prefers-color-scheme: dark){.f{fill:#0b0b0b}.p{fill:rgba(255,255,255,0.09)}}</style>',
  '<defs><pattern id="bm-trame" width="10" height="10" patternUnits="userSpaceOnUse">',
  '<circle class="p" cx="5" cy="5" r="1.3"/></pattern></defs>',
  '<rect class="f" width="100%" height="100%"/>',
  '<rect width="100%" height="100%" fill="url(#bm-trame)"/>',
  '</svg>',
].join('')

// Repli : la même trame en fond fixe, si la scène est refusée (voile imposé).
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
  UserMessage: bulleAQueue('user', CONTOUR),
  AssistantMessage: bulleAQueue('assistant', CONTOUR_CLAUDE),
}
const SIMPLE: ThemeStyle = { UserMessage: bulle('user'), AssistantMessage: bulle('assistant') }

// Du plus complet au plus simple : un build qui refuse une partie du look
// garde ce qu'il sait dessiner.
export const LOOKS: readonly ThemeSetArgs[] = [
  { colors: COLORS, backdrop: { scene: SCENE, glass: VOILE }, style: BD },
  { colors: COLORS, backdrop: TRAME, style: BD },
  { colors: COLORS, style: BD },
  { colors: COLORS, style: SIMPLE },
  { colors: COLORS },
]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const look of LOOKS) {
      try {
        // Pas de message si `isDrawn` est faux : au démarrage, la fenêtre de
        // l'app n'est souvent pas encore reliée ; le thème est gardé et se
        // dessine dès qu'elle l'est.
        await $.theme.set(look)
        break
      } catch (error) {
        $.ui.log(`bulles-messages : ${String(error)}`)
      }
    }
    return next(e)
  })

  // Dessine la scène de trame, et seulement la nôtre.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== 'bulles-messages' || e.props.scene !== SCENE) return next(e)
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={TRAME_SVG} alt="Trame de points discrète" />
  })
}
