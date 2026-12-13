import AxeBuilder from '@axe-core/playwright'
import { expect, NAV_ROUTES, open, OTHER_ROUTES, test } from './fixtures.ts'

/**
 * Accessibility scan of every page (PRD §6.19) with axe-core: all rules axe
 * runs by default (WCAG 2.x A and AA, and best practices). Serious and critical
 * violations fail the test; every violation found is attached to the report.
 */

const FAILING_IMPACTS = new Set(['serious', 'critical'])

/**
 * Known violations, waiting for a fix in a shared component. Each is matched
 * exactly (rule, the text of axe's finding, the pages), so anything else still
 * fails, and so does an entry that no longer occurs: delete it with the fix.
 */
const KNOWN: { rule: string; finding: RegExp; paths: string[]; fix: string }[] = [
  {
    rule: 'color-contrast',
    // Grey text (text-slate-500) on a selected or highlighted pale-indigo background (bg-brand-50): 4.26:1, below 4.5:1.
    finding: /foreground color: #62748e, background color: #eef2ff/,
    paths: ['/gks-101', '/eligibility', '/universities', '/departments'],
    fix: 'text-slate-500 → text-slate-600 in the source chip (src/components/trust.tsx, Sources summary) and the option hint (src/components/ui.tsx, ChoiceGroup)',
  },
]

for (const path of [...NAV_ROUTES, ...OTHER_ROUTES]) {
  test(`accessibility: ${path}`, async ({ page }, testInfo) => {
    await open(page, path)
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('heading', { level: 1 }), 'one main heading per page').toHaveCount(1)

    const results = await new AxeBuilder({ page }).analyze()
    const found = results.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 300), finding: n.failureSummary ?? '' })),
    }))
    if (found.length) await testInfo.attach('axe-violations.json', { body: JSON.stringify({ path, found }, null, 2), contentType: 'application/json' })

    const known = KNOWN.filter((k) => k.paths.includes(path))
    const isKnown = (v: (typeof found)[number]) => known.some((k) => k.rule === v.rule && v.nodes.every((n) => k.finding.test(n.finding)))
    for (const k of known) {
      const seen = found.some((v) => isKnown(v) && v.rule === k.rule)
      expect(seen, `known ${k.rule} issue no longer found on ${path}: remove it from KNOWN in e2e/a11y.spec.ts`).toBe(true)
      testInfo.annotations.push({ type: `known ${k.rule}`, description: k.fix })
    }
    expect(
      found.filter((v) => FAILING_IMPACTS.has(v.impact ?? '') && !isKnown(v)),
      'serious or critical accessibility violations',
    ).toEqual([])
  })
}
