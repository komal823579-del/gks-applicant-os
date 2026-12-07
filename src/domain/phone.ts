/**
 * Korean phone numbers as the official files print them, turned into numbers
 * a phone can call from abroad. The files write the same thing in several
 * ways; each is read the way it is meant in Korean usage:
 *
 * - "31-219-2925/2170" and "2-2173-2065, 2569": a second number that shares
 *   the first one's area code and exchange.
 * - "53-810-7883 /6": a second number that differs only in the last digit.
 * - "42-850-9142~44": a range (9142 to 9144); the first number is linked.
 * - "041-560-1701", "+82-064-741-6751": the trunk 0 of the area code, which
 *   is dropped after +82.
 * - "+8251-200-6442", "-82-55-320-3182": a missing hyphen or a misprinted
 *   plus sign before the country code.
 * - "+82 43 649 1182", "+8251 200 6442", "+82-(0)51-629-6846", "(+82) 2-…":
 *   spaces between the parts, and the trunk 0 or country code in brackets.
 */

export interface PhoneNumber {
  /** International form with hyphens, e.g. "+82-31-219-2925". */
  display: string
  /** tel: link, e.g. "tel:+82312192925". */
  href: string
}

export interface PhoneEntry {
  numbers: PhoneNumber[]
  /** A range such as "~44" that follows the first number, shown as printed. */
  range?: string
  /** False when reading the entry changed more than adding +82, e.g. it was split or a trunk 0 dropped (then show the printed text too). */
  shownAsPrinted: boolean
}

/** National part of a number: without the country code or the trunk 0. */
function national(text: string): string {
  return text
    .trim()
    .replace(/^\(\s*\+?\s*82\s*\)[-\s]*/, '')
    .replace(/^[+-]?\s*82[-\s]?/, '')
    .replace(/^\(0\)[-\s]*/, '')
    .replace(/^0/, '')
    .replace(/(\d)\s+(?=\d)/g, '$1-')
}

function toNumber(nationalNumber: string): PhoneNumber {
  return { display: `+82-${nationalNumber}`, href: `tel:+82${nationalNumber.replace(/\D/g, '')}` }
}

/**
 * The numbers in one printed phone entry. Text that does not look like a phone
 * number gives an empty list, so callers can fall back to the printed text.
 */
export function parseKoreanPhone(printed: string): PhoneEntry {
  const text = printed.trim().replace(/^\/\s*/, '')
  const [head, ...others] = text.split(/\s*[/,]\s*/)
  const rangeMatch = /^(.*?)(\s*~\s*\d+)$/.exec(head)
  const first = national(rangeMatch ? rangeMatch[1] : head)
  if (!/^\d{1,3}-\d{3,4}-\d{4}$/.test(first)) return { numbers: [], shownAsPrinted: false }

  const numbers = [toNumber(first)]
  for (const other of others) {
    if (/^[+-]?\d{1,4}-\d{3,4}-\d{4}$/.test(other)) {
      numbers.push(toNumber(national(other)))
    } else if (/^\d{1,4}$/.test(other)) {
      // Replace as many trailing digits of the first number as the short form has.
      const digits = first.replace(/\D/g, '')
      const kept = digits.slice(0, digits.length - other.length) + other
      // Put the hyphens back where the first number had them.
      let i = 0
      numbers.push(toNumber(first.replace(/\d/g, () => kept[i++])))
    } else {
      return { numbers: [], shownAsPrinted: false }
    }
  }
  const range = rangeMatch ? rangeMatch[2].replace(/\s+/g, '') : undefined
  const shown = numbers.map((n) => n.display.slice(4)).join(', ') + (range ?? '')
  return { numbers, range, shownAsPrinted: shown === text || `+82-${shown}` === text }
}
