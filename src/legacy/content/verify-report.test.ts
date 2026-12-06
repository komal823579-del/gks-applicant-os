import { it } from 'vitest'
import { CYCLES } from './cycles'
import { DOCUMENT_RULES, DOCUMENTS } from './documents'
import { ELIGIBILITY } from './eligibility'
import { FAQ } from './faq'
import { JOURNEY } from './journey'

it('prints items still marked verify', () => {
  if (!import.meta.env.PRINT_VERIFY) return
  const out: string[] = []
  for (const c of CYCLES) {
    const facts = [...c.levels.map((l) => l.duration), ...c.trackFacts.embassy, ...c.trackFacts.university, ...c.universityChoice, ...c.language, ...c.benefitCaveats, ...c.benefits.flatMap((b) => b.facts)]
    for (const f of facts) if (f.verification === 'verify') out.push(`[${c.shortName}] ${f.text}`)
    for (const b of c.benefits) if (b.amountVerification === 'verify') out.push(`[${c.shortName} amount] ${b.title}: ${b.amount}`)
    for (const e of c.timeline) if (e.verification === 'verify') out.push(`[${c.shortName} timeline] ${e.title} — ${e.date.display}`)
  }
  for (const s of JOURNEY) for (const f of s.facts) if (f.verification === 'verify') out.push(`[Journey: ${s.title}] ${f.text}`)
  for (const [p, docs] of Object.entries(DOCUMENTS)) for (const d of docs) if (d.verification === 'verify') out.push(`[${p} document] ${d.name}`)
  for (const [p, rules] of Object.entries(DOCUMENT_RULES)) for (const f of rules) if (f.verification === 'verify') out.push(`[${p} document rule] ${f.text}`)
  for (const [p, e] of Object.entries(ELIGIBILITY)) for (const r of [e.previousScholarship, e.withdrawnRecently, e.koreanEducation]) if (r.verification === 'verify') out.push(`[${p} eligibility] ${r.text}`)
  for (const q of FAQ) if (q.verification === 'verify') out.push(`[FAQ] ${q.question}`)
  console.log(out.join('\n'))
})
