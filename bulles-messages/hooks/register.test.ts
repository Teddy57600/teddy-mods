import { expect, test } from 'claude-code/testing'

test('au démarrage, la bulle pêche est posée dans les deux modes', async ($, on) => {
  const sets: unknown[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('theme.set', (_, e) => {
    sets.push(e)
    return { value: { isDrawn: true, requestId: 't' } }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(1)
  const look = JSON.stringify(sets[0])
  expect(look).toContain('"bg-user-message":"#fae6db"')
  expect(look).toContain('"bg-user-message":"#3f2c23"')
  expect(look).toContain('"radius":20')
})

test('si le style est refusé, les couleurs de la bulle restent', async ($, on) => {
  const sets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.log', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    const look = JSON.stringify(e)
    sets.push(look)
    if (look.includes('"style"')) throw new Error('style inconnu')
    return { value: { isDrawn: true, requestId: 't' } }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(2)
  expect(sets[1]).not.toContain('"style"')
  expect(sets[1]).toContain('bg-user-message')
})
