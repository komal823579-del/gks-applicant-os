import { CycleNotice } from '../components/CycleNotice'
import { FactList, SourceChips, VerifyBadge } from '../components/Facts'
import { ProgramSwitcher } from '../components/ProgramSwitcher'
import { useProgramView } from '../components/useProgramView'
import { Card, PageHeader, SectionTitle } from '../components/ui'
import { CURRENT_CYCLE_BY_PROGRAM } from '../content/cycles'

export function ProgramsPage() {
  const [program, setProgram] = useProgramView()
  const cycle = CURRENT_CYCLE_BY_PROGRAM[program]
  const nf = new Intl.NumberFormat('en')

  return (
    <div className="space-y-5">
      <PageHeader title="Tracks & universities" intro="How the program is structured, how many scholars are selected, and the rules for choosing universities." />
      <ProgramSwitcher value={program} onChange={setProgram} />
      <CycleNotice cycle={cycle} />

      <Card>
        <SectionTitle>Program length</SectionTitle>
        <ul className="divide-y divide-slate-100">
          {cycle.levels.map((l) => (
            <li key={l.id} className="py-2.5 first:pt-0 last:pb-0">
              <p className="font-medium text-slate-900">{l.label}</p>
              <p className="text-slate-700">{l.duration.text}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <VerifyBadge verification={l.duration.verification} />
                <SourceChips ids={l.duration.sourceIds} />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Number of scholars: {nf.format(cycle.totalScholars)}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {cycle.quotas.map((q) => (
            <div key={q.track} className="rounded-xl bg-slate-50 p-3">
              <p className="flex justify-between font-semibold text-slate-900">
                <span>{q.label}</span>
                <span>{nf.format(q.total)}</span>
              </p>
              <table className="mt-2 w-full text-sm">
                <caption className="sr-only">{q.label} quota breakdown</caption>
                <tbody>
                  {q.rows.map((r) => (
                    <tr key={r.label} className="border-t border-slate-200">
                      <th scope="row" className="py-1.5 pr-2 text-left font-normal text-slate-700">
                        {r.label}
                        {r.detail && <span className="block text-xs text-slate-500">{r.detail}</span>}
                      </th>
                      <td className="py-1.5 text-right font-medium tabular-nums text-slate-900">{nf.format(r.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
        {cycle.quotaNote && <p className="mt-3 text-sm text-slate-500">{cycle.quotaNote}</p>}
        <SourceChips ids={cycle.quotaSourceIds} className="mt-2" />
      </Card>

      <Card>
        <SectionTitle>Embassy Track</SectionTitle>
        <FactList facts={cycle.trackFacts.embassy} />
      </Card>

      <Card>
        <SectionTitle>University Track</SectionTitle>
        <FactList facts={cycle.trackFacts.university} />
      </Card>

      <Card>
        <SectionTitle>Choosing universities</SectionTitle>
        <FactList facts={cycle.universityChoice} />
      </Card>

      <Card>
        <SectionTitle>Korean language requirement</SectionTitle>
        <FactList facts={cycle.language} />
      </Card>
    </div>
  )
}
