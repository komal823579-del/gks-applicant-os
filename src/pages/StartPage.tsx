import { StageCard, StagePicker } from '../components/Stage'
import { Button, Card, ChoiceGroup, PageHeader } from '../components/ui'
import type { ProgramId } from '../content/model'
import { getStage } from '../content/stages'
import { useNow } from '../pwa/usePwa'
import type { CountryChoice } from '../storage/schema'
import { useProfile } from '../storage/hooks'

export function StartPage() {
  const [profile, setProfile] = useProfile()
  const now = useNow()
  const stage = profile.stage ? getStage(profile.stage) : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Start here"
        intro="Where are you in the GKS process? Pick the stage that fits best. You can change it at any time; it is saved only on this device."
      />

      <Card>
        <StagePicker value={profile.stage} onChange={(id) => setProfile({ stage: id })} />
      </Card>

      {stage && <StageCard stage={stage} now={now} />}

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">About you (optional)</h2>
        <p className="mt-1 text-sm text-slate-600">These choices tailor what later sections show. Like your stage, they are saved only on this device.</p>
        <div className="mt-4 space-y-5">
          <ChoiceGroup<ProgramId>
            legend="Which programme are you interested in?"
            value={profile.program ?? undefined}
            onChange={(v) => setProfile({ program: v })}
            options={[
              { value: 'gks-u', label: 'Undergraduate (GKS-U)', hint: 'Bachelor’s or associate degree' },
              { value: 'gks-g', label: 'Graduate (GKS-G)', hint: 'Master’s or doctoral degree' },
            ]}
            columns={2}
          />
          <ChoiceGroup<CountryChoice>
            legend="Which country are you a citizen of?"
            value={profile.country ?? undefined}
            onChange={(v) => setProfile({ country: v })}
            options={[
              { value: 'IN', label: 'India', hint: 'Shows India-specific places, contacts and apostille steps' },
              { value: 'other', label: 'Another country', hint: 'Check your embassy’s own notices' },
            ]}
            columns={2}
          />
          {(profile.stage || profile.program || profile.country) && (
            <Button variant="ghost" onClick={() => setProfile({ stage: null, program: null, level: null, country: null, track: 'undecided' })}>
              Clear these choices
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
