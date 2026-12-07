/**
 * Contacts from each university's own overview PDF (S6): the contact section
 * of NIIED's template ("Inquiry and application address": who to ask, and
 * where to send documents). Copied as printed, misprints included; staff
 * names are left out where an office is given, and so is a private address
 * printed elsewhere in one file. Each value was checked against the PDF with
 * scripts/research/check_overview_contacts.py.
 *
 * The overviews often give other numbers and e-mail addresses than the
 * guideline's Appendix C and D (another person in the same office, or a
 * general address). Both are shown; `note` says where one looks misprinted.
 */
import data from '../data/gksu-2027-overview-contacts.json'
import type { ContactList } from './university-contacts'

export interface OverviewWebsite {
  url: string
  /** The label printed with it, if any. */
  label?: string
}

export interface OverviewContact {
  universityId: string
  programme: ContactList
  /** The overview file, as in the university's sourceFiles. */
  source: { zip: string; file: string }
  campus?: string
  /** What the contact is for, when it is not the GKS office (our wording). */
  about?: string
  office?: string
  /** Phone numbers as printed. */
  phones: string[]
  /** Printed labels of the phone numbers, in the same order. */
  phoneLabels?: string[]
  fax?: string[]
  emails: string[]
  websites?: OverviewWebsite[]
  /** Heading of the address when it is not where to send application documents (close to the printed heading). */
  mailingLabel?: string
  /** Address lines as printed (a line can be a whole address). */
  mailing?: string[]
  mailingKo?: string[]
  hours?: string
  /** Other lines of the contact section, as printed. */
  other?: string[]
  /** The overview has no contact section. */
  noContactSection?: boolean
  /** What to check, in our words: misprints and differences from the guideline. */
  note?: string
}

export const OVERVIEW_CONTACTS_CHECKED: string = data.checked
export const OVERVIEW_CONTACTS: readonly OverviewContact[] = data.entries as OverviewContact[]

const ORDER: ContactList[] = ['embassy', 'uic', 'associate']

/** A university's overview contacts, Embassy Track first. */
export function overviewContactsFor(universityId: string): OverviewContact[] {
  return OVERVIEW_CONTACTS.filter((c) => c.universityId === universityId).sort((a, b) => ORDER.indexOf(a.programme) - ORDER.indexOf(b.programme))
}
