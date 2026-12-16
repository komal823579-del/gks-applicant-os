import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ExportActions } from '../components/ExportActions'
import { localYmd, todayLabel } from '../components/exportText'
import type { Tone } from '../components/tones'
import { BlockLabel, CheckedOn, FactList, RequirementItem, Sources, TrustBadge, VerificationBadge, YearBadge } from '../components/trust'
import { GksuBasisNotices } from '../components/notices'
import { Fold } from '../components/fold'
import { plural, type FoldCount } from '../components/foldCounts'
import { Icon } from '../components/Icon'
import { PageIndex } from '../components/NextStep'
import { Badge, Button, Callout, Card, PageHeader, SectionTitle, Segmented } from '../components/ui'
import { GKSU_2027_REQUIREMENTS } from '../content/gksu-2027/requirements'
import { LIFE_REQUIREMENTS } from '../content/life-requirements'
import type { Coverage, Requirement } from '../content/model'
import {
  ALLOWANCE_START,
  BENEFIT_RECORD_IDS,
  COVERAGE_HINTS,
  COVERAGE_LABELS,
  COVERAGE_ORDER,
  EXPENSES_CHECKED,
  EXPENSE_CATEGORIES,
  LIVING_COST,
  PHASES,
  TYPE_HINTS,
  TYPE_LABELS,
  YEAR_LABEL,
  type PlannerCategory,
} from '../content/tools/expenses'
import {
  MAX_CUSTOM_LINES,
  breakdowns,
  budgetLines,
  budgetText,
  budgetTotals,
  canAddCustom,
  customIds,
  formatAmount,
  formatNumber,
  hasBudget,
  nextCustomId,
  parseAmount,
} from '../domain/expenses'
import { useExpenses, useProfile } from '../storage/hooks'
import { CURRENCIES, MAX_LABEL_CHARS, type Currency, type ExpenseLine } from '../storage/schema'
import { getStore } from '../storage/store'

const COVERAGE_TONES: Record<Coverage, Tone> = {
  covered: 'good',
  'potentially-covered': 'brand',
  'not-covered': 'neutral',
  unknown: 'warn',
}

const CURRENCY_NAMES: Record<Currency, string> = { INR: 'Indian rupee', KRW: 'Korean won', USD: 'US dollar' }

const fieldClass =
  'mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200 disabled:bg-slate-100 disabled:text-slate-500'
const linkClass = 'font-medium text-brand-700 underline underline-offset-2'

const requirementById = (id: string): Requirement | undefined => [...GKSU_2027_REQUIREMENTS, ...LIFE_REQUIREMENTS].find((r) => r.id === id)

/** The stored line, read at the moment of a change (not from an earlier render). */
const storedLine = (id: string): ExpenseLine | undefined => getStore().getSnapshot().expenses.lines[id]

/** An amount box: what is typed is saved as soon as it is a valid amount. */
function AmountField({
  id,
  name,
  currency,
  amount,
  disabled,
  focusOnMount,
  onAmount,
}: {
  id: string
  /** What the amount is for, read out with the label. */
  name: string
  currency: Currency
  amount: number | null
  disabled?: boolean
  focusOnMount?: boolean
  onAmount: (amount: number | null) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focusOnMount) ref.current?.focus()
  }, [focusOnMount])
  const shown = draft ?? (amount === null ? '' : formatNumber(amount, currency))
  const parsed = draft === null ? null : parseAmount(draft)
  const error = parsed && !parsed.ok ? parsed.error : null
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        Your estimate <span className="sr-only">for {name}</span> ({currency})
      </label>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={shown}
        disabled={disabled}
        onChange={(e) => {
          setDraft(e.target.value)
          const p = parseAmount(e.target.value)
          if (p.ok) onAmount(p.amount)
        }}
        onBlur={() => {
          if (draft !== null && parseAmount(draft).ok) setDraft(null)
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={fieldClass}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  )
}

function CoverageBadge({ coverage }: { coverage: Coverage }) {
  return (
    <Badge tone={COVERAGE_TONES[coverage]} title={COVERAGE_HINTS[coverage]}>
      {COVERAGE_LABELS[coverage]}
    </Badge>
  )
}

function CategoryItem({
  category: c,
  line,
  currency,
  onAmount,
  onSkip,
}: {
  category: PlannerCategory
  line: ExpenseLine | undefined
  currency: Currency
  onAmount: (amount: number | null) => void
  onSkip: (skip: boolean) => void
}) {
  const skip = line?.skip === true
  return (
    <li id={`expense-${c.id}`} className="scroll-mt-20 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-semibold text-slate-900">{c.title}</h3>
      <div className="mt-1 flex flex-wrap gap-1">
        <Badge title={`${TYPE_HINTS[c.expenseType]} Our planning group, not an official rule.`}>{TYPE_LABELS[c.expenseType]}</Badge>
        <CoverageBadge coverage={c.coverage} />
        {c.indiaFigures && c.indiaFigures.length > 0 && <Badge tone="warn">India figures</Badge>}
      </div>
      <details className="group/cost mt-1 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
          About this cost
          <Icon name="chevronDown" className="h-4 w-4 transition group-open/cost:rotate-180" />
        </summary>
        <div className="mt-1 space-y-2">
          <p className="leading-relaxed text-slate-700">{c.description}</p>
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
            <p className="font-medium text-slate-900">Coverage: what the guideline says</p>
            <div className="mt-1 flex flex-wrap gap-1">
              <TrustBadge trust="official" />
              <YearBadge label={YEAR_LABEL} tone="neutral" />
              <VerificationBadge verification={c.coverageVerification} />
            </div>
            <p className="mt-1 leading-relaxed text-slate-800">{c.coverageNote}</p>
            <p className="mt-1 text-xs text-slate-600">Based on the benefit records {c.coverageBasis.join(', ')} (shown under “What GKS pays”).</p>
            <Sources ids={c.sourceIds} />
          </div>
          {c.officialFigures && c.officialFigures.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
              <BlockLabel trust="official" />
              <FactList facts={c.officialFigures} showYear />
            </div>
          )}
          {c.indiaFigures && c.indiaFigures.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
              <div className="mb-2 flex flex-wrap gap-1">
                <TrustBadge trust="official" />
                <Badge tone="warn">India only</Badge>
              </div>
              <FactList facts={c.indiaFigures} showYear />
            </div>
          )}
          {c.advice && (
            <p className="flex flex-wrap items-center gap-1 text-slate-700">
              <TrustBadge trust="platform-guidance" />
              <span>{c.advice}</span>
            </p>
          )}
          {c.links && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {c.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className={linkClass}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
      <div className="mt-1 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <AmountField id={`amount-${c.id}`} name={c.title} currency={currency} amount={line?.amount ?? null} disabled={skip} onAmount={onAmount} />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={skip} onChange={(e) => onSkip(e.target.checked)} className="h-4 w-4 accent-brand-700" />
          <span>
            Not needed <span className="sr-only">({c.title})</span>
          </span>
        </label>
      </div>
      {skip && <p className="mt-1 text-xs text-slate-600">Left out of the totals.</p>}
    </li>
  )
}

function CustomItem({
  id,
  line,
  currency,
  focusOnMount,
  onRename,
  onAmount,
  onRemove,
}: {
  id: string
  line: ExpenseLine
  currency: Currency
  focusOnMount: boolean
  onRename: (label: string) => void
  onAmount: (amount: number | null) => void
  onRemove: () => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const label = line.label ?? ''
  const empty = draft !== null && draft.trim() === ''
  return (
    <li className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <label htmlFor={`${id}-label`} className="block text-sm font-medium text-slate-800">
        Name of the expense
      </label>
      <input
        id={`${id}-label`}
        type="text"
        autoComplete="off"
        value={draft ?? label}
        maxLength={MAX_LABEL_CHARS}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          // An empty name is not saved: the line keeps its last name.
          if (draft !== null && draft.trim() !== '') onRename(draft.trim())
          setDraft(null)
        }}
        aria-describedby={empty ? `${id}-label-error` : undefined}
        className={fieldClass}
      />
      {empty && (
        <p id={`${id}-label-error`} className="mt-1 text-sm text-rose-700">
          A line needs a name. Leave the box empty and the last name is kept; use Remove to delete the line.
        </p>
      )}
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <AmountField id={`${id}-amount`} name={label} currency={currency} amount={line.amount} focusOnMount={focusOnMount} onAmount={onAmount} />
        <Button variant="danger" onClick={onRemove}>
          Remove <span className="sr-only">{label}</span>
        </Button>
      </div>
    </li>
  )
}

function AddCustomForm({ disabled, onAdd }: { disabled: boolean; onAdd: (label: string) => void }) {
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = label.trim()
    if (name === '') {
      setError('Enter a name for the expense first.')
      return
    }
    onAdd(name)
    setLabel('')
    setError('')
  }
  return (
    <form onSubmit={submit} className="mt-4" noValidate>
      <label htmlFor="new-expense-label" className="block text-sm font-medium text-slate-800">
        Name of a new expense
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <input
          id="new-expense-label"
          type="text"
          autoComplete="off"
          value={label}
          maxLength={MAX_LABEL_CHARS}
          disabled={disabled}
          onChange={(e) => setLabel(e.target.value)}
          aria-describedby={error ? 'new-expense-error' : undefined}
          className={`${fieldClass} min-w-0 flex-1 basis-48`}
        />
        <Button type="submit" variant="secondary" disabled={disabled} className="mt-1">
          Add expense
        </Button>
      </div>
      {error && (
        <p id="new-expense-error" className="mt-1 text-sm text-rose-700">
          {error}
        </p>
      )}
      {disabled && <p className="mt-1 text-sm text-slate-600">You have added the most lines this planner keeps ({MAX_CUSTOM_LINES}).</p>}
    </form>
  )
}

export function ExpensesPage() {
  const [profile] = useProfile()
  const [plan, { setCurrency, setLine }] = useExpenses()
  const persistent = getStore().persistent
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const { currency } = plan
  const totals = budgetTotals(budgetLines(plan))
  const benefitRecords = BENEFIT_RECORD_IDS.map(requirementById).filter((r): r is Requirement => r !== undefined)
  const allowanceRecord = requirementById(ALLOWANCE_START.requirementId)

  const setAmount = (id: string, amount: number | null) => {
    const prev = storedLine(id)
    const next: ExpenseLine = { ...prev, amount }
    // An empty planner line is not kept; a line the user added keeps its name.
    if (prev?.label === undefined && amount === null && !next.skip) setLine(id, null)
    else setLine(id, next)
  }

  const setSkip = (id: string, skip: boolean) => {
    const amount = storedLine(id)?.amount ?? null
    if (!skip && amount === null) setLine(id, null)
    else setLine(id, skip ? { amount, skip: true } : { amount })
  }

  const rename = (id: string, label: string) => {
    const prev = storedLine(id)
    if (prev) setLine(id, { ...prev, label })
  }

  const addCustom = (label: string) => {
    const id = nextCustomId(getStore().getSnapshot().expenses)
    setLine(id, { label, amount: null })
    setJustAdded(id)
  }

  const clearAll = () => {
    if (!window.confirm('Clear every amount and every line you added? The currency stays. This cannot be undone.')) return
    for (const id of Object.keys(getStore().getSnapshot().expenses.lines)) setLine(id, null)
  }

  const phaseCounts = (id: string): FoldCount[] => {
    const lines = EXPENSE_CATEGORIES.filter((c) => c.phase === id).map((c) => plan.lines[c.id])
    const entered = lines.filter((l) => l && !l.skip && l.amount !== null && l.amount !== undefined).length
    return [{ label: `${entered} of ${lines.length} with an amount`, tone: entered ? 'advice' : 'neutral' }]
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense planner"
        intro="Plan the costs of applying and moving to Korea, and see which ones GKS covers. Your amounts are saved only on this device."
        meta={
          <>
            <YearBadge label={YEAR_LABEL} />
            <CheckedOn date={EXPENSES_CHECKED} />
          </>
        }
      />

      {!persistent && (
        <Callout tone="warn" icon="alert" title="Your budget is not being saved">
          This browser is blocking storage (for example in a private window), so your amounts will be lost when you close the tab. Download or copy the
          budget before you leave.
        </Callout>
      )}

      <GksuBasisNotices
        program={profile.program}
        subject="planner"
        before={[
          {
            key: 'estimates',
            icon: 'info',
            tone: 'brand',
            title: 'Your estimates, not official figures',
            children: (
              <p>
                The app does not suggest typical amounts and has no exchange rates. Official figures appear only where an official page states them, with the
                source, in the currency the source uses.
              </p>
            ),
          },
        ]}
      />

      <PageIndex
        items={[
          { id: 'what-gks-pays', label: 'What GKS pays' },
          ...PHASES.map((p) => ({ id: p.id, label: p.title })),
          { id: 'own-lines', label: 'Your own lines' },
          { id: 'totals', label: 'Totals' },
        ]}
      />

      <Fold
        id="what-gks-pays"
        icon="gift"
        title="What GKS pays"
        hint="The official benefits, and how this planner tags each cost."
        counts={[{ label: plural(benefitRecords.length, 'official point'), tone: 'official' }]}
      >
        <BlockLabel trust="official" year={YEAR_LABEL} />
        <ul className="space-y-4">
          {benefitRecords.map((r) => (
            <li key={r.id}>
              <RequirementItem requirement={r} />
            </li>
          ))}
        </ul>
        <h3 className="font-semibold text-slate-900">How this planner tags each cost</h3>
        <BlockLabel trust="platform-guidance" />
        <dl className="space-y-2 text-sm">
          {COVERAGE_ORDER.map((c) => (
            <div key={c}>
              <dt>
                <CoverageBadge coverage={c} />
              </dt>
              <dd className="mt-0.5 text-slate-700">{COVERAGE_HINTS[c]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-slate-700">
          “Required” and “Optional” are our planning groups, not official rules. Required: {TYPE_HINTS.required.toLowerCase()} Optional:{' '}
          {TYPE_HINTS.optional.toLowerCase()}
        </p>
      </Fold>

      <Card>
        <SectionTitle id="currency">Currency of your budget</SectionTitle>
        <Segmented<Currency> label="Currency" value={currency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} onChange={setCurrency} />
        <p className="mt-2 text-sm text-slate-700">
          {CURRENCIES.map((c) => `${c}: ${CURRENCY_NAMES[c]}`).join(' · ')}. Enter every amount in {currency}. Changing the currency changes the label of
          every amount; it does not convert them.
        </p>
      </Card>

      {PHASES.map((phase) => (
        <Fold key={phase.id} id={phase.id} icon={phase.id === 'after-selection' ? 'plane' : 'doc'} open title={phase.title} hint={phase.intro} counts={phaseCounts(phase.id)}>
          {phase.id === 'after-selection' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-inset ring-slate-200">
                <h3 className="font-semibold text-slate-900">When the allowance starts</h3>
                <div className="mt-1">
                  <BlockLabel trust="official" year="2024 orientation book" />
                </div>
                {allowanceRecord && <RequirementItem requirement={allowanceRecord} />}
                <div className="mt-3">
                  <FactList facts={[ALLOWANCE_START.fact]} showYear />
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-1 text-slate-700">
                  <TrustBadge trust="platform-guidance" />
                  <span>{ALLOWANCE_START.advice}</span>
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-inset ring-slate-200">
                <h3 className="font-semibold text-slate-900">Living costs in Korea</h3>
                <div className="mt-1">
                  <BlockLabel trust="official" />
                </div>
                <FactList facts={[LIVING_COST]} showYear />
              </div>
            </div>
          )}
          <ul className="space-y-5">
            {EXPENSE_CATEGORIES.filter((c) => c.phase === phase.id).map((c) => (
              <CategoryItem
                key={c.id}
                category={c}
                line={plan.lines[c.id]}
                currency={currency}
                onAmount={(amount) => setAmount(c.id, amount)}
                onSkip={(skip) => setSkip(c.id, skip)}
              />
            ))}
          </ul>
        </Fold>
      ))}

      <Card>
        <SectionTitle id="own-lines">Your own lines</SectionTitle>
        <p className="-mt-1 mb-3 text-sm text-slate-600">
          Add costs the list does not have. The app does not tag them as required or covered: they are counted under “Your own lines”.
        </p>
        <ul className="space-y-5">
          {customIds(plan).map((id) => (
            <CustomItem
              key={id}
              id={id}
              line={plan.lines[id]}
              currency={currency}
              focusOnMount={id === justAdded}
              onRename={(label) => rename(id, label)}
              onAmount={(amount) => setAmount(id, amount)}
              onRemove={() => setLine(id, null)}
            />
          ))}
        </ul>
        <AddCustomForm disabled={!canAddCustom(plan)} onAdd={addCustom} />
      </Card>

      <Card>
        <SectionTitle id="totals">Totals</SectionTitle>
        <p className="-mt-1 text-sm text-slate-600">Your estimates in {currency}. Lines marked “Not needed” are left out.</p>
        <p className="mt-2 text-lg font-semibold text-slate-900">
          Total of your estimates: <span className="whitespace-nowrap">{formatAmount(totals.total, currency)}</span>
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {totals.entered} {totals.entered === 1 ? 'line' : 'lines'} with an amount, {totals.missing} without an amount, {totals.skipped} not needed.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {breakdowns(totals).map((b) => (
            <div key={b.id}>
              <h3 className="text-sm font-semibold text-slate-900">{b.title}</h3>
              <dl className="mt-1 divide-y divide-slate-100 text-sm">
                {b.rows.map((row) => (
                  <div key={row.key} className="flex justify-between gap-3 py-1">
                    <dt className="text-slate-700">{row.label}</dt>
                    <dd className="whitespace-nowrap font-medium text-slate-900">{formatAmount(row.amount, currency)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-1">
          <ExportActions
            what="budget"
            filename={`gks-expense-plan-${localYmd()}.txt`}
            getText={() => budgetText(getStore().getSnapshot().expenses, todayLabel())}
            disabled={!hasBudget(plan)}
          />
          <Button variant="danger" onClick={clearAll} disabled={!hasBudget(plan)}>
            Clear all estimates
          </Button>
        </div>
      </Card>
    </div>
  )
}
