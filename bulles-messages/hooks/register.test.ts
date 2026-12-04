import { expect, test } from 'claude-code/testing'

const DRAWN = { value: { isDrawn: true, requestId: 't' } } as const

test('au démarrage, la bulle à queue est posée dans les deux modes', async ($, on) => {
  const sets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('theme.set', (_, e) => {
    sets.push(JSON.stringify(e))
    return DRAWN
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(1)
  const look = sets[0] ?? ''
  expect(look).toContain('"bg-user-message":"#fae6db"')
  expect(look).toContain('"bg-user-message":"#3f2c23"')
  expect(look).toContain('"slice":[24,24,36,24]')
  expect(look).toContain('"paddingBottom":28')
})

test('si le dessin est refusé, la bulle arrondie reste', async ($, on) => {
  const sets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    const look = JSON.stringify(e)
    sets.push(look)
    if (look.includes('"fill"')) throw new Error('fill inconnu')
    return DRAWN
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(2)
  expect(sets[1]).toContain('"radius":20')
  expect(sets[1]).not.toContain('"fill"')
})

test('si le style est refusé, les couleurs de la bulle restent', async ($, on) => {
  const sets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    const look = JSON.stringify(e)
    sets.push(look)
    if (look.includes('"style"')) throw new Error('style inconnu')
    return DRAWN
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(3)
  expect(sets[2]).not.toContain('"style"')
  expect(sets[2]).toContain('bg-user-message')
})
