/**
 * University GKS contacts, as NIIED published them in the 2027 GKS-U
 * guideline: Appendix C (Embassy Track) and Appendix D (University Track: UIC
 * and Associate Degree). The guideline lists an office, phone, fax and e-mail
 * for each university; it names no staff. Phone and fax numbers are as
 * printed, without the country code (+82). Office names keep the guideline's
 * wording; only spaces lost in the PDF text are restored.
 *
 * The extracted appendix text is kept in
 * docs/research/data/gksu-2027-guideline-appendix-cd.txt; a test checks that
 * every number and address below appears there, and that none is missing.
 */

export type ContactList = 'embassy' | 'uic' | 'associate'

export interface UniversityContactLine {
  /** Phone numbers as printed, e.g. "2-2173-2065, 2569" (a second extension). */
  phones: string[]
  fax?: string
  emails: string[]
}

export interface UniversityContact {
  universityId: string
  list: ContactList
  /** Number of the row in the guideline's table. */
  row: number
  office: string
  /** Campus, when the guideline gives more than one contact for a university. */
  campus?: string
  lines: UniversityContactLine[]
  /** What looks wrong in the printed entry, compared with other official listings. */
  note?: string
}

export const CONTACT_LIST_LABELS: Record<ContactList, string> = {
  embassy: 'Embassy Track (Guideline Appendix C)',
  uic: 'University Track, UIC (Guideline Appendix D)',
  associate: 'University Track, Associate Degree (Guideline Appendix D)',
}

const c = (
  list: ContactList,
  row: number,
  universityId: string,
  office: string,
  phones: string[],
  fax: string | undefined,
  emails: string[],
  extra: Partial<UniversityContact> = {},
): UniversityContact => ({ universityId, list, row, office, lines: [{ phones, fax, emails }], ...extra })

export const UNIVERSITY_CONTACTS_2027: UniversityContact[] = [
  // Appendix C. Contacts of Universities Staff (Embassy Track)
  c('embassy', 1, 'ajou', 'International Admission Office', ['31-219-2170'], '31-219-2924', ['podo1125@ajou.ac.kr']),
  c('embassy', 2, 'bufs', 'International Affairs Team', ['51-509-6855'], '51-509-5340', ['20266825@bufs.ac.kr']),
  c('embassy', 3, 'changwon', 'Office of International Affairs', ['55-213-2633'], '55-213-2639', ['admission@changwon.ac.kr']),
  c('embassy', 4, 'cheongju', 'International Affairs Team', ['43-299-7422'], '43-229-8944', ['korea@cju.ac.kr']),
  c('embassy', 5, 'chonnam', 'Office of International Affairs', ['62-530-1277'], '62-530-1269', ['cnugks@jnu.ac.kr']),
  c('embassy', 6, 'chosun', 'International affairs team', ['62-230-6494'], '62-608-5229', ['sykim21@chosun.ac.kr']),
  c('embassy', 7, 'chung-ang', 'Office of International Affairs', ['2-820-6574'], '2-813-8069', ['leesunho123@cau.ac.kr']),
  c('embassy', 8, 'chungbuk', 'Office of International Affairs', ['43-249-1867'], '43-268-2068', ['jk.oia@cbnu.ac.kr']),
  c('embassy', 9, 'chungnam', 'Office of International Affairs', ['42-821-8825'], '42-821-5125', ['okcnu@cnu.ac.kr']),
  c('embassy', 10, 'daegu-catholic', 'International Dept.', ['53-859-4227'], undefined, ['k1004sally@cu.ac.kr']),
  c('embassy', 11, 'daegu', 'Office of International Affairs', ['53-850-5684'], '53-850-5699', ['cym2435@daegu.ac.kr']),
  c('embassy', 12, 'daejeon', 'Institute of International Affairs', ['42-280-2182'], '24-272-8533', ['nayeon@dju.kr'], {
    note: 'The fax number is printed as 24-272-8533; Daejeon’s area code is 42, so this may be a misprint.',
  }),
  c('embassy', 13, 'dong-a', 'Office of International Affairs', ['51-200-6442'], '51-200-6445', ['bk1016@dau.ac.kr']),
  c('embassy', 14, 'dongguk', 'Office of International Students', ['2-2260-3440'], undefined, ['kgsp@dongguk.edu']),
  c('embassy', 15, 'ewha', 'International Student Affairs Team', ['2-3277-6988'], '2-3277-7175', ['rachel.law@ewha.ac.kr']),
  c('embassy', 16, 'gyeongkuk', 'Office of International Affairs', ['54-820-7102'], '54-820-7108', ['anukorea@gknu.ac.kr']),
  c('embassy', 17, 'gyeongsang', 'Office of International Affairs', ['55-772-0273'], undefined, ['gnugks@gnu.ac.kr']),
  c('embassy', 18, 'hanbat', 'Office of International Affairs', ['42-821-1397', '42-828-8656'], '42-821-1566', ['seon@hanbat.ac.kr', 'choe@hanbat.ac.kr']),
  c('embassy', 19, 'hufs', 'Office of Int’al Admissions & Management', ['2-2173-2065, 2569'], '2-2173-2877', ['Internationalhufs@hufs.ac.kr'], {
    note: 'The university’s overview prints the second extension as 2659, not 2569: one of the two may be a misprint.',
  }),
  c('embassy', 20, 'hannam', 'Center for International Relations', ['42-629-7710'], '42-629-7779', ['cir@hnu.kr'], {
    note: 'The university’s overview gives the phone as 42-629-7510, not 7710: one of the two may be a misprint.',
  }),
  c('embassy', 21, 'hansung', 'International Admission Student Services center', ['2-760-5590'], '2-760-4299', ['sjbaek@hansung.kr']),
  c('embassy', 22, 'hanyang', 'Office of International Admission', ['2-2220-2845'], '2-2220-1798', ['hmyoo01@hanyang.ac.kr']),
  c('embassy', 23, 'hongik', 'Office of International Affairs', ['2-320-3222'], undefined, ['yunjin.L@hongik.ac.kr']),
  c('embassy', 24, 'hoseo', 'International Cooperation & Student Support Team', ['41-540-9522'], '41-540-9718', ['jihyekim@hoseo.edu']),
  c('embassy', 25, 'incheon-national', 'International Service Center', ['32-835-9571'], '32-835-0736', ['admission@inu.ac.kr']),
  c('embassy', 26, 'inha', 'Global Talent Recruitment Team', ['32-860-8252'], '32-863-2930', ['bowon@inha.ac.kr']),
  c('embassy', 27, 'inje', 'Office of International Affairs', ['55-320-3605'], undefined, ['bertrum@inje.ac.kr']),
  c('embassy', 28, 'jeju', 'Office of International Affairs', ['64-754-8244'], '64-702-0563', ['intl1@jejunu.ac.kr']),
  c('embassy', 29, 'jeonbuk', 'Office of International Affairs', ['63-270-4757'], '63-270-2099', ['kgsp@jbnu.ac.kr']),
  c('embassy', 30, 'kangwon', 'Office of International Affairs', ['33-250-7615'], undefined, ['enter@kangwon.ac.kr'], { campus: 'Chuncheon Campus' }),
  c('embassy', 30, 'kangwon', 'International Student Support Team, Planning & Research Support Division, Samcheok Campus', ['33-570-6228'], undefined, ['ll22ya@kangwon.ac.kr'], {
    campus: 'Samcheok·Dogye Campus',
  }),
  c('embassy', 30, 'kangwon', 'Division of Planning Support, Gangneung Campus', ['33-640-2778'], '33-640-1703', ['intl_gks@kangwon.ac.kr'], {
    campus: 'Gangneung·Wonju Campus',
  }),
  c('embassy', 31, 'keimyung', 'International Cooperation Team', ['53-580-6596'], '53-715-2015', ['dkyoon@kmu.ac.kr']),
  c('embassy', 32, 'kongju', 'Office of International Affairs', ['41-850-0862'], '41-850-8158', ['gks_oia@kongju.ac.kr']),
  c('embassy', 33, 'konyang', 'International Education Dept.', ['42-730-5134'], '41-730-5383', ['ghkd137@konyang.ac.kr'], {
    note: 'Appendix C prints the phone as 42-730-5134; Appendix D and the university’s own overview give 41-730-5134.',
  }),
  c('embassy', 34, 'kookmin', 'International Affairs Division', ['2-910-5835'], '2-910-5835', ['gksa@kookmin.ac.kr'], {
    note: 'Appendix C prints the same number for phone and fax; Appendix D gives the fax as 2-910-5830.',
  }),
  c('embassy', 35, 'knut', 'Office of International Affairs', ['43-841-5779'], '43-841-5824', ['seji@ut.ac.kr']),
  c('embassy', 36, 'korea', 'International Education Team', ['2-3290-5156'], '2-922-5820', ['admission@korea.ac.kr']),
  c('embassy', 37, 'koreatech', 'GEC Global Education Team Dept.', ['41-560-1022'], '41-560-2509', ['inter@koreatech.ac.kr']),
  c('embassy', 38, 'kunsan', 'Institute of Int’l Affairs & Language Education', ['63-469-4928'], '63-469-4135', ['ksnugks@kunsan.ac.kr']),
  {
    universityId: 'kyung-hee',
    list: 'embassy',
    row: 39,
    office: 'Global Admission',
    lines: [
      { phones: ['2-961-9286~7'], fax: '2-961-2230', emails: ['gks_adm@khu.ac.kr'] },
      { phones: ['31-201-3961~4'], fax: '31-201-3969', emails: ['ciss_gc@khu.ac.kr'] },
    ],
  },
  c('embassy', 40, 'kyungdong', 'School of Global Convergence Studies', ['31-869-9711'], '31-869-9719', ['leeki21b@kduniv.ac.kr']),
  c('embassy', 41, 'kyungpook', 'Office of International Affairs', ['53-950-2434'], '53-950-2419', ['gks2000@knu.ac.kr']),
  c('embassy', 42, 'kyungsung', 'The office of International Programs', ['51-663-4062'], '51-663-4069', ['ksb08@ks.ac.kr']),
  c('embassy', 43, 'kyungwoon', 'International Dept.', ['54-479-1232'], undefined, ['syeon@ikw.ac.kr']),
  c('embassy', 44, 'mokwon', 'International Cooperation', ['42-892-7134'], '42-829-7139', ['clem90@mokwon.ac.kr'], {
    note: 'The university’s overview prints the phone as 42-829-7134, and the fax here starts with 829 too: 892 may be a misprint.',
  }),
  c('embassy', 45, 'myongji', 'Office of International Affairs', ['2-300-1513'], undefined, ['ksh27@mju.ac.kr', 'yjh134679@mju.ac.kr']),
  c('embassy', 46, 'pai-chai', 'Office of International Affairs', ['42-520-5243'], '70-4850-8306', ['intl@pcu.ac.kr']),
  c('embassy', 47, 'postech', 'Admissions Office', ['54-279-3626, 3029'], '54-279-3725', ['postech-iuadmission@postech.ac.kr'], {
    note: 'The university’s overview prints the second number as 3629, not 3029: one of the two may be a misprint.',
  }),
  c('embassy', 48, 'pukyong', 'Office of International Affairs', ['51-629-6846'], '51-629-6910', ['gks-admission@pknu.ac.kr']),
  c('embassy', 49, 'pusan', 'PNU International', ['51-510-3856'], '51-510-3851', ['gksapply@pusan.ac.kr']),
  c('embassy', 50, 'sejong', 'One-Stop Service Center (Enrollment Management Team)', ['2-6935-2620'], undefined, ['sos@sejong.ac.kr', 'hssong@sejong.ac.kr']),
  c('embassy', 51, 'semyung', 'International Affairs', ['43-649-1182'], '43-644-7177', ['intl@semyung.ac.kr']),
  c('embassy', 52, 'seokyeong', 'GKS Office', ['2-940-2958'], '2-940-2959', ['skugks@skuniv.ac.kr']),
  c('embassy', 53, 'snu', 'Office of Admissions', ['2-880-2060'], '2-873-5021', ['snuadmit2@snu.ac.kr']),
  c('embassy', 54, 'seoultech', 'International Student Support Team, Office of International Affairs', ['2-970-9206'], '2-970-9229', ['admission@seoultech.ac.kr']),
  c('embassy', 55, 'silla', 'International Affairs Team', ['51-999-5516'], '51-999-5519', ['interpro2@silla.ac.kr']),
  c('embassy', 56, 'sogang', 'Office of International Affairs', ['2-705-8268, 8045'], '2-705-8060', ['applysogang@sogang.ac.kr']),
  c('embassy', 57, 'soonchunhyang', 'Office of Global Education & Exchange', ['41-530-1307'], '41-530-1381', ['pes@sch.ac.kr']),
  c('embassy', 58, 'soongsil', 'Office of International Affairs', ['2-820-0782, 0777'], undefined, ['boy@ssu.ac.kr', 'soog.chun@ssu.ac.kr']),
  c('embassy', 59, 'sun-moon', 'International Support Team', ['41-530-2078'], '41-530-2075', ['istudent@sunmoon.ac.kr']),
  c('embassy', 60, 'sunchon', 'Office of International Affairs', ['61-750-3147'], '61-750-3149', ['411024@scnu.ac.kr']),
  c('embassy', 61, 'skku', 'Office of International Student Services', ['2-760-0016'], '2-760-0030', ['fore@skku.edu']),
  c('embassy', 62, 'sungshin', 'International Affairs and Services Team', ['2-920-7994'], undefined, ['intadmission@sungshin.ac.kr']),
  c('embassy', 63, 'catholic', 'Office of International Affairs', ['2-2164-4823'], '2-2164-4391', ['ksy7557@catholic.ac.kr']),
  c('embassy', 64, 'tongmyong', 'Office of International Affairs', ['51-629-3018'], '51-629-3019', ['chaepari@tu.ac.kr']),
  c('embassy', 65, 'unist', 'Undergraduate Admissions Team', ['52-217-1122'], '52-217-1129', ['iadm@unist.ac.kr']),
  c('embassy', 66, 'uos', 'Office of International Affairs', ['2-6490-6662'], '2-6490-6664', ['iice-under@uos.ac.kr']),
  c('embassy', 67, 'ulsan', 'International Office', ['52-220-5957'], '52-224-2061', ['uouinternational@naver.com'], {
    note: 'The guideline prints a Naver (Korean web-mail) address for this office, not a university one.',
  }),
  c('embassy', 68, 'wonkwang', 'Office of International Affairs', ['63-850-5843'], '63-850-5753', ['bon5752@wku.ac.kr']),
  c('embassy', 69, 'yeungnam', 'International Student Services Team', ['53-810-7883'], '53-810-4702', ['yuiss@yu.ac.kr']),
  c('embassy', 70, 'yonsei', 'Office of Admissions', ['2-2123-4131'], undefined, ['ysadms@yonsei.ac.kr']),

  // Appendix D. Contacts of Universities Staff (University Track): UIC
  c('uic', 1, 'ajou', 'International Admission Office', ['31-219-2170'], '31-219-2924', ['podo1125@ajou.ac.kr']),
  c('uic', 2, 'daegu', 'Office of International Affairs', ['53-850-5684'], '53-850-5699', ['cym2435@daegu.ac.kr']),
  c('uic', 3, 'dong-a', 'Office of International Affairs', ['51-200-6442'], '51-200-6445', ['bk1016@dau.ac.kr']),
  c('uic', 4, 'inje', 'Office of International Affairs', ['55-320-3605'], '55-333-5208', ['bertrum@inje.ac.kr']),
  c('uic', 5, 'keimyung', 'International Cooperation Team', ['53-580-6596'], '53-715-2015', ['dkyoon@kmu.ac.kr']),
  c('uic', 6, 'konyang', 'International Affairs', ['41-730-5134'], '41-730-5383', ['ghkd137@konyang.ac.kr']),
  c('uic', 7, 'kookmin', 'International Affairs Division', ['2-910-5835'], '2-910-5830', ['gksa@kookmin.ac.kr'], {
    note: 'The University Track plan file prints the e-mail as gska@kookmin.ac.kr; Appendix C and D both print gksa@kookmin.ac.kr.',
  }),
  c('uic', 8, 'koreatech', 'GEC Global Education Team Dept.', ['41-560-1022'], '41-560-2509', ['inter@koreatech.ac.kr']),
  c('uic', 9, 'sungshin', 'Office of International Affairs and Services', ['2-920-7994'], undefined, ['intadmission@sungshin.ac.kr']),
  c('uic', 10, 'yeungnam', 'International Student Academic Affairs Team', ['53-810-7883'], '53-810-4702', ['yuiss@yu.ac.kr']),
  c('uic', 11, 'dong-eui', 'Office of Global Cooperation', ['51-860-3183'], '51-860-3344', ['yebhin@dit.ac.kr']),
  c('uic', 12, 'kyungbok', 'Dept of International Affairs', ['31-570-9884'], undefined, ['ischung@kbu.ac.kr']),
  c('uic', 13, 'osan', 'Office of International Affairs', ['31-371-7423'], '31-371-7422', ['kth@osan.ac.kr']),

  // Appendix D: Associate Degree
  c('associate', 1, 'bist', 'International Dept.', ['51-330-7009'], '51-330-7349', ['9225@go.bist.ac.kr']),
  c('associate', 2, 'cheju-halla', 'Office of International Affairs', ['64-741-6751'], '64-741-7434', ['oia@chu.ac.kr']),
  c('associate', 3, 'dong-eui', 'Office of Global Cooperation', ['51-860-3183'], '51-860-3344', ['yebhin@dit.ac.kr']),
  c('associate', 4, 'induk', 'Office of International Affairs', ['2-950-7196'], undefined, ['yojhkim@induk.ac.kr']),
  c('associate', 5, 'kuma', 'Office of International Affairs', ['42-850-9142~44'], '42-850-9149', ['sij781112@pro.ac.kr', 'jwryu@pro.ac.kr', 'qjatlr0206@pro.ac.kr'], {
    note: 'The University Track plan file and the institution’s own overview give the phone as 44-850-9141~4 (and the overview the fax as 44-850-9149); the institution is in Sejong (area code 44), so the area code 42 here may be a misprint.',
  }),
  c('associate', 6, 'kyungbok', 'Dept of International Affairs', ['31-570-9884'], undefined, ['ischung@kbu.ac.kr']),
  c('associate', 7, 'kyung-in', 'Global Education Team', ['32-540-0402'], '32-546-9739', ['avande2000@kiwu.ac.kr']),
  c('associate', 8, 'kit', 'Office of International Affairs', ['51-320-1291'], '51-328-9551', ['songhy@kit.ac.kr']),
  c('associate', 9, 'ync', 'International Affairs', ['53-650-9521'], '53-621-9847', ['yjb@ync.ac.kr']),
]

/** The contacts listed for a university, Embassy Track first. */
export function contactsFor(universityId: string): UniversityContact[] {
  return UNIVERSITY_CONTACTS_2027.filter((x) => x.universityId === universityId)
}

/** "+82-31-219-2170" for a number printed as "31-219-2170" (Korea's country code is 82). */
export function internationalNumber(printed: string): string {
  return `+82-${printed}`
}

/** A tel: link for the first full number in a printed entry, e.g. "2-2173-2065, 2569" → "tel:+82221732065". */
export function telHref(printed: string): string {
  const first = printed.split(/[,~]/)[0].trim()
  return `tel:+82${first.replace(/\D/g, '')}`
}
