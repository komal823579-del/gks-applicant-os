import { test } from './fixtures.ts'

/**
 * PRD §7 flows D–F. Their pages (expense planner, application guide, writing
 * workspace, interview preparation, after selection, Korea arrival) are still
 * placeholders, so these are skeletons: the steps are written down, and each
 * test is finished when its pages land (mirror the Vitest journey, then check
 * what only a browser shows: saving across a reload, copying, the phone layout).
 */

test.describe('Flow D: applicant calculating expenses (PRD §7, §6.9)', () => {
  test.fixme('Home → Expense Planner → enter costs → add custom expenses → review total → save/copy budget', async ({ page }) => {
    // 1. open(page, '/'), follow the link to the Expense planner (/expenses).
    // 2. Enter an amount for a "before application" category (e.g. apostille) and one "after selection" category.
    // 3. Add a custom expense with a label and an amount; check it is labelled as a personal estimate.
    // 4. Check the totals: required vs optional, and covered / potentially covered / not covered, add up.
    // 5. Reload: the amounts are still there (saved on the device only).
    // 6. Copy or export the budget and check the text (context.grantPermissions(['clipboard-read', 'clipboard-write'])).
    // 7. Check no universal cost estimate is shown without a source.
    void page
  })
})

test.describe('Flow E: applicant preparing the application (PRD §7, §6.12–6.14)', () => {
  test.fixme('Home → Application guide → Personal Statement → Study Plan → Checklist → Interview preparation', async ({ page }) => {
    // 1. open(page, '/'), go to the Application guide (/apply); official steps and "Our advice" are visibly separate.
    // 2. Open the Writing workspace (/writing): draft a Personal Statement section under the Form 2 headings.
    // 3. Switch to the Study Plan (Form 3 headings) and draft a section; reload: both drafts are kept.
    // 4. Open the Master Checklist (/checklist) and mark the writing items.
    // 5. Open Interview preparation (/interview): official information with its source, practice questions, save a note.
    void page
  })
})

test.describe('Flow F: selected applicant (PRD §7, §6.17, §6.18)', () => {
  test.fixme('Home → Selected stage → After selection → pre-departure → Korea arrival', async ({ page }) => {
    // 1. open(page, '/start') and choose "Selected for GKS"; Home shows that stage.
    // 2. Follow "What to do next" to After selection (/after-selection): final choice, documents, invitation letter, visa,
    //    with "Not verified" where the guideline is silent (visa type and documents for GKS scholars).
    // 3. Continue to the pre-departure steps, then Korea arrival (/arrival): official steps (registration within 90 days,
    //    address change within 15 days, emergency numbers) separate from practical tips.
    void page
  })
})
