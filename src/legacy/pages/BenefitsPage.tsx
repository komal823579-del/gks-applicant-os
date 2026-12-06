import { CycleNotice } from '../components/CycleNotice'
import { FactList, VerifyBadge } from '../components/Facts'
import { ProgramSwitcher } from '../components/ProgramSwitcher'
import { useProgramView } from '../components/useProgramView'
import { Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { CURRENT_CYCLE_BY_PROGRAM } from '../content/cycles'

export function BenefitsPage() {
  const [program, setProgram] = useProgramView()
  const cycle = CURRENT_CYCLE_BY_PROGRAM[program]

  return (
    <div className="space-y-5">
      <PageHeader title="Scholarship benefits" intro="What the scholarship pays for, as written in the official guideline." />
      <ProgramSwitcher value={program} onChange={setProgram} />
      <CycleNotice cycle={cycle} />

      {cycle.benefits.map((b) => (
        <Card key={b.id}>
          <SectionTitle>{b.title}</SectionTitle>
          {b.amount && (
            <div className="-mt-1 mb-3 rounded-xl bg-brand-50 p-3">
              <p className="text-sm font-semibold leading-relaxed text-brand-900">{b.amount}</p>
              {b.amountVerification && (
                <div className="mt-1.5">
                  <VerifyBadge verification={b.amountVerification} />
                </div>
              )}
            </div>
          )}
          <FactList facts={b.facts} />
        </Card>
      ))}

      <Callout tone="warn" icon="alert" title="Important conditions">
        <FactList facts={cycle.benefitCaveats} className="divide-amber-200" />
      </Callout>
    </div>
  )
}
