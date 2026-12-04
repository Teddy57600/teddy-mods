import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'usage-limits',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: { hasSurvey: false },
} as const

const NOW = Date.parse('2026-11-08T21:00:00Z')
const usage = {
  value: {
    startedAt: NOW,
    context: { window: 200_000 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 14, resetsAt: new Date(NOW + 2 * 3_600_000).toISOString() },
      { kind: 'seven_day', percentUsed: 40, resetsAt: new Date(NOW + 80 * 3_600_000).toISOString() },
    ],
  },
}

test('dans le terminal, la bande est une ligne de texte', async ($, on) => {
  on('session.usage', () => usage)
  // Ce hook tient le rôle du moteur, qui dessine ce qu'il y a sous la bande.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ type: 'Text', text: /5 h/ }))?.text).toContain('14%')
  await ui.unmount()
})

test('sur le desktop, la bande est une carte SVG', async ($, on) => {
  on('session.usage', () => usage)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  await ui.unmount()
})

test('avec le style anneaux, la carte montre un anneau par fenêtre', { options: { style: 'anneaux' } }, async ($, on) => {
  on('session.usage', () => usage)
  on('clock.now', () => ({ value: NOW }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const drawn = JSON.stringify(await ui.drawn())

  expect(drawn).toContain('UTILISATION')
  expect(drawn).toContain('Fenêtre de 5 h')
  expect(drawn).toContain('40%')
  await ui.unmount()
})

test('avec le style anneaux, la semaine montre les jours restants', { options: { style: 'anneaux' } }, async ($, on) => {
  on('session.usage', () => usage)
  on('clock.now', () => ({ value: NOW }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const drawn = JSON.stringify(await ui.drawn())

  // Dimanche 08/11 au soir, réinitialisation le jeudi 12/11 au matin : 4 jours.
  expect(drawn).toContain('(4 j)')
  await ui.unmount()
})

test('avec le style anneaux, le jour de la réinitialisation affiche « auj. »', { options: { style: 'anneaux' } }, async ($, on) => {
  on('session.usage', () => usage)
  // Deux heures avant la réinitialisation de la semaine : même jour de calendrier.
  on('clock.now', () => ({ value: NOW + 78 * 3_600_000 }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(JSON.stringify(await ui.drawn())).toContain('(auj.)')
  await ui.unmount()
})

test('par défaut, la carte garde le style classique', async ($, on) => {
  on('session.usage', () => usage)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>moteur</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(JSON.stringify(await ui.drawn())).toContain("LIMITES D'USAGE")
  await ui.unmount()
})
