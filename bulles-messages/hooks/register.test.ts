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
  expect(look).toContain('M74 56C72 66 74 72 79 79')
  expect(look.split('"shadow"').length - 1).toBe(2)
  // La trame de points en fond.
  expect(look).toContain('"backdrop"')
  expect(look).toContain('"repeat":true')
})

test('si le fond est refusé, les bulles BD restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"backdrop"'))

  expect(sets.length).toBe(2)
  expect(sets[1]).not.toContain('"backdrop"')
  expect(sets[1]).toContain('"slice":[24,24,36,24]')
})

test('si le dessin est refusé, les bulles arrondies restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"fill"'))

  expect(sets.length).toBe(3)
  expect(sets[2]).toContain('"radius":20')
  expect(sets[2]).toContain('"AssistantMessage"')
  expect(sets[2]).not.toContain('"fill"')
})

test('si le style est refusé, les couleurs des bulles restent', async ($, on) => {
  const sets = await start($, on, look => look.includes('"style"'))

  expect(sets.length).toBe(4)
  expect(sets[3]).not.toContain('"style"')
  expect(sets[3]).toContain('bg-user-message')
})
