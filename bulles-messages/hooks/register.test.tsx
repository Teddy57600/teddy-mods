import { expect, test, type TestBody } from 'claude-code/testing'

const DRAWN = { value: { isDrawn: true, requestId: 't' } } as const

// Démarre une session : `refuse` dit quels looks le moteur simulé rejette.
const start = async (
  $: Parameters<TestBody>[0],
  on: Parameters<TestBody>[1],
  refuse: (look: string) => boolean,
): Promise<string[]> => {
  const sets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    const look = JSON.stringify(e)
    sets.push(look)
    if (refuse(look)) throw new Error('refusé')
    return DRAWN
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  return sets
}

test('au démarrage, le look BD complet est posé en une fois', async ($, on) => {
  const sets = await start($, on, () => false)

  expect(sets.length).toBe(1)
  const look = sets[0] ?? ''
  // Couleurs des deux bulles, dans les deux modes.
  expect(look).toContain('"bg-user-message":"#fae6db"')
  expect(look).toContain('"bg-user-message":"#3f2c23"')
  expect(look).toContain('"bg-assistant-message":"#efebe3"')
  expect(look).toContain('"bg-assistant-message":"#33302b"')
  // Les deux bulles à queue, avec leur ombre.
  expect(look).toContain('"UserMessage"')
  expect(look).toContain('"AssistantMessage"')
  expect(look).toContain('C61 70 68 76 78.5 78.5')
  // Le contour encre, un par bulle, couleur du texte.
  expect(look.split('"strokeWidth":2').length - 1).toBe(2)
  expect(look).toContain('"color":"text-assistant-message"}')
  expect(look.split('"shadow"').length - 1).toBe(2)
  // La trame de points en scène, avec un voile allégé.
  expect(look).toContain('"scene":"trame"')
  expect(look).toContain('"glass":{"blur":0,"opacity":0.35}')
})

test('si la scène est refusée, la trame passe en fond fixe', async ($, on) => {
  const sets = await start($, on, look => look.includes('"scene"'))

  expect(sets.length).toBe(2)
  expect(sets[1]).toContain('"repeat":true')
  expect(sets[1]).toContain('"slice":[24,24,36,24]')
})

test('si tout fond est refusé, les bulles BD restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"backdrop"'))

  expect(sets.length).toBe(3)
  expect(sets[2]).not.toContain('"backdrop"')
  expect(sets[2]).toContain('"slice":[24,24,36,24]')
})

test('si le dessin est refusé, les bulles arrondies restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"fill"'))

  expect(sets.length).toBe(4)
  expect(sets[3]).toContain('"radius":20')
  expect(sets[3]).toContain('"AssistantMessage"')
  expect(sets[3]).not.toContain('"fill"')
})

test('si le style est refusé, les couleurs des bulles restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"style"'))

  expect(sets.length).toBe(5)
  expect(sets[4]).not.toContain('"style"')
  expect(sets[4]).toContain('bg-user-message')
})

const BACKDROP = {
  plugin: 'bulles-messages',
  component: 'Backdrop',
  requestId: 'backdrop',
  props: { scene: 'trame', plugin: 'bulles-messages', glass: { blur: 0, opacity: 0.35 } },
} as const

test('sur le desktop, la scène dessine la trame de points', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const drawn = JSON.stringify(await ui.find({ type: 'Svg' }))

  expect(drawn).toContain('pattern')
  expect(drawn).toContain('prefers-color-scheme: dark')
  await ui.unmount()
})

test("la scène d'un autre mod est laissée au moteur", async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BACKDROP, props: { ...BACKDROP.props, plugin: 'autre' }, surface: 'desktop' })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('pas de message quand aucune fenêtre ne dessine encore le thème', async ($, on) => {
  const logs: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', (_, e) => {
    logs.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'no attached desktop or mobile client draws themes yet' } }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(logs).toEqual([])
})
