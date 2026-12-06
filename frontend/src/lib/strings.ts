/**
 * Storefront chrome strings (English + Khmer).
 *
 * Scope on purpose: **navigation and page furniture only**. Menu names,
 * descriptions and branch copy come from the kitchen's database, so they stay in
 * whichever language the kitchen typed them — translating them here would put a
 * second, unmaintained copy of the menu in the codebase.
 *
 * Khmer wording needs a native read-through before launch: these are my
 * translations, not a professional review. Keep them short and literal rather
 * than clever, so a reviewer can correct them quickly.
 *
 * Anything longer than a sentence, or anything a customer might screenshot (the
 * order confirmation), should wait for that review.
 */

export type Lang = 'en' | 'km';

export const LANGS: readonly Lang[] = ['en', 'km'] as const;

export const STRINGS = {
  en: {
    skipToContent: 'Skip to content',
    navHome: 'Home',
    navMenu: 'Menu',
    navAbout: 'Our story',
    navContact: 'Contact',
    navAccount: 'My account',
    cart: 'Cart',
    cartEmpty: 'Cart, empty',
    language: 'Language',
    languageNote:
      'Navigation and page furniture are translated. Menu names and descriptions come from the kitchen and stay as typed.',
    close: 'Close',
    footerTagline: 'Japanese cuisine in Cambodia.',
    footerTagline2:
      'Sushi, rolls and warm dishes across four Phnom Penh branches.',
    footerExplore: 'Explore',
    footerOrders: 'Orders',
    footerVisit: 'Visit us',
    footerCity: 'Phnom Penh, Cambodia',
    footerBranches: 'Branch addresses, opening hours and the map →',
    footerConnected: 'Stay connected',
    footerSocialPending:
      'Official social links will appear here once confirmed.',
    footerStaff: 'Staff sign-in',
    footerPrices:
      'Menu prices are live · pay in cash on delivery or collection',
    decorationsShow: 'Show decorations',
    decorationsHide: 'Hide decorations',
    menuEyebrow: 'Fresh inspiration',
    menuTitle: 'Find your favorite.',
    menuLoading: 'Loading the menu from the kitchen…',
    menuCount:
      "{dishes} dishes across {categories} categories, read live from the kitchen's menu.",
    searchLabel: 'Search the menu',
    searchPlaceholder: 'Try salmon or tempura',
    allItems: 'All items',
    viewDish: 'View dish',
    askAtCounter: 'Ask at counter',
    // Menu results
    dishesShown: '{count} dishes',
    matchingSearch: 'matching “{term}”',
    noDishesTitle: 'No dishes found',
    noDishesBody: 'Try another search.',
    clearSearch: 'Clear search',
    // Branch locator
    contactTitle: 'Find your branch.',
    contactIntro:
      "Four kitchens in Phnom Penh. Addresses, phone numbers and hours come straight from the restaurant's records.",
    branchesUnavailable: 'Branches unavailable',
    loadingBranches: 'Loading branches…',
    branchLocator: 'Branch locator',
    filterBranches: 'Filter branches',
    filterBranchesAria: 'Filter branches by name or address',
    openNow: 'Open now',
    branchesShown: '{shown} of {total} branches',
    nearestBranch: 'nearest {distance}',
    noBranchOpen: 'No branch is open right now. Untick “Open now” to see them all.',
    noBranchMatch: 'No branch matches that filter.',
    branchOpen: 'Open',
    branchClosed: 'Closed',
    moreActionsFor: 'More actions for {name}',
    showOnMap: 'Show on map',
    callBranch: 'Call {phone}',
    directions: 'Directions',
    orderFromHere: 'Order from here',
    yourAddress: 'Your address',
    addressPlaceholder: 'Enter your address or area to find the nearest branch',
    clearAddress: 'Clear address',
    useMyLocation: 'Use my current location',
    nearMe: 'Near me',
    locating: 'Locating…',
    mapLoading: 'Loading the map…',
    mapError:
      'The map tiles could not load. Check your connection — the branch links still work.',
    somethingElse: 'Something else?',
    somethingElseBody:
      'For anything about an order you have already placed, reply to the message the restaurant sent you — that reaches the staff directly.',
    seeOrders: 'See your orders →',
  },
  km: {
    skipToContent: 'រំលងទៅមាតិកា',
    navHome: 'ទំព័រដើម',
    navMenu: 'ម៉ឺនុយ',
    navAbout: 'អំពីយើង',
    navContact: 'ទំនាក់ទំនង',
    navAccount: 'គណនីរបស់ខ្ញុំ',
    cart: 'កន្ត្រក',
    cartEmpty: 'កន្ត្រក ទទេ',
    language: 'ភាសា',
    languageNote:
      'ការរុករក និងព័ត៌មានទូទៅត្រូវបានបកប្រែ។ ឈ្មោះមុខម្ហូប និងការពិពណ៌នា មកពីផ្ទះបាយ ហើយរក្សាទុកដើម។',
    close: 'បិទ',
    footerTagline: 'ម្ហូបជប៉ុននៅកម្ពុជា។',
    footerTagline2:
      'ស៊ូស៊ី រមៀល និងម្ហូបក្តៅៗ នៅសាខាបួនក្នុងរាជធានីភ្នំពេញ។',
    footerExplore: 'ស្វែងរក',
    footerOrders: 'ការបញ្ជាទិញ',
    footerVisit: 'មកកាន់យើង',
    footerCity: 'ភ្នំពេញ កម្ពុជា',
    footerBranches: 'អាសយដ្ឋានសាខា ម៉ោងបើក និងផែនទី →',
    footerConnected: 'តាមដានពួកយើង',
    footerSocialPending:
      'តំណបណ្ដាញសង្គមផ្លូវការ នឹងបង្ហាញនៅទីនេះ ពេលបញ្ជាក់រួច។',
    footerStaff: 'ចូលសម្រាប់បុគ្គលិក',
    footerPrices:
      'តម្លៃម៉ឺនុយគឺផ្ទាល់ · បង់ជាសាច់ប្រាក់ពេលដឹកជញ្ជូន ឬមកយក',
    decorationsShow: 'បង្ហាញការតុបតែង',
    decorationsHide: 'លាក់ការតុបតែង',
    menuEyebrow: 'ការបំផុសគំនិតថ្មី',
    menuTitle: 'រកមុខម្ហូបដែលអ្នកចូលចិត្ត។',
    menuLoading: 'កំពុងទាញយកម៉ឺនុយពីផ្ទះបាយ…',
    menuCount:
      '{dishes} មុខម្ហូប ក្នុង {categories} ប្រភេទ អានផ្ទាល់ពីម៉ឺនុយផ្ទះបាយ។',
    searchLabel: 'ស្វែងរកក្នុងម៉ឺនុយ',
    searchPlaceholder: 'សាកល្បង សាល់ម៉ុន ឬ តេមពួរ៉ា',
    allItems: 'ទាំងអស់',
    viewDish: 'មើលម្ហូប',
    askAtCounter: 'សួរនៅកន្លែងគិតលុយ',
    // Menu results
    dishesShown: '{count} មុខម្ហូប',
    matchingSearch: 'ត្រូវនឹង “{term}”',
    noDishesTitle: 'រកមិនឃើញមុខម្ហូប',
    noDishesBody: 'សាកល្បងស្វែងរកម្តងទៀត។',
    clearSearch: 'សម្អាតការស្វែងរក',
    // Branch locator
    contactTitle: 'រកសាខារបស់អ្នក។',
    contactIntro:
      'ផ្ទះបាយបួនកន្លែងនៅភ្នំពេញ។ អាសយដ្ឋាន លេខទូរស័ព្ទ និងម៉ោងបើក មកពីកំណត់ត្រារបស់ភោជនីយដ្ឋានផ្ទាល់។',
    branchesUnavailable: 'មិនអាចបង្ហាញសាខាបានទេ',
    loadingBranches: 'កំពុងទាញយកសាខា…',
    branchLocator: 'កន្លែងរកសាខា',
    filterBranches: 'ចម្រាញ់សាខា',
    filterBranchesAria: 'ចម្រាញ់សាខាតាមឈ្មោះ ឬអាសយដ្ឋាន',
    openNow: 'បើកឥឡូវ',
    branchesShown: 'សាខា {shown} ក្នុងចំណោម {total}',
    nearestBranch: 'ជិតបំផុត {distance}',
    noBranchOpen: 'មិនមានសាខាបើកឥឡូវទេ។ ឈប់ធីក “បើកឥឡូវ” ដើម្បីមើលទាំងអស់។',
    noBranchMatch: 'មិនមានសាខាត្រូវនឹងការចម្រាញ់នេះទេ។',
    branchOpen: 'បើក',
    branchClosed: 'បិទហើយ',
    moreActionsFor: 'សកម្មភាពបន្ថែមសម្រាប់ {name}',
    showOnMap: 'បង្ហាញលើផែនទី',
    callBranch: 'ទូរស័ព្ទទៅ {phone}',
    directions: 'ផ្លូវទៅ',
    orderFromHere: 'កុម្ម៉ង់ពីទីនេះ',
    yourAddress: 'អាសយដ្ឋានរបស់អ្នក',
    addressPlaceholder: 'បញ្ចូលអាសយដ្ឋាន ឬតំបន់របស់អ្នក ដើម្បីរកសាខាជិតបំផុត',
    clearAddress: 'សម្អាតអាសយដ្ឋាន',
    useMyLocation: 'ប្រើទីតាំងបច្ចុប្បន្ន',
    nearMe: 'ក្បែរខ្ញុំ',
    locating: 'កំពុងរកទីតាំង…',
    mapLoading: 'កំពុងទាញយកផែនទី…',
    mapError:
      'មិនអាចទាញយកក្រឡាផែនទីបានទេ។ ពិនិត្យការតភ្ជាប់ — តំណសាខានៅដំណើរការ។',
    somethingElse: 'រឿងផ្សេងទៀត?',
    somethingElseBody:
      'សម្រាប់បញ្ហាអំពីការបញ្ជាទិញដែលអ្នកបានធ្វើរួច សូមឆ្លើយតបទៅសារដែលភោជនីយដ្ឋានបានផ្ញើមកអ្នក — វាទៅដល់បុគ្គលិកដោយផ្ទាល់។',
    seeOrders: 'មើលការបញ្ជាទិញរបស់អ្នក →',
  },
} as const satisfies Record<Lang, Record<string, string>>;

/** Every key the UI may ask for, derived from the English dictionary. */
export type StringKey = keyof typeof STRINGS.en;

/** The name of each language, written in itself — never translated. */
export const LANG_LABEL: Record<Lang, string> = { en: 'English', km: 'ខ្មែរ' };

/**
 * Fills `{name}` slots in a translated sentence.
 *
 * Kept dead simple rather than pulling in a formatting library: the only two
 * variables on the site are counts, and word order differs between English and
 * Khmer ("128 dishes across 15 categories" vs "១២៨ មុខម្ហូប ក្នុង ១៥ ប្រភេទ"), so the
 * template has to be translatable as a whole. An unknown slot is left visible
 * instead of becoming `undefined` on screen.
 */
export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in vars ? String(vars[key]) : whole,
  );
}

/** Anything that carries both an English and an optional Khmer version. */
export type Localizable = {
  name: string;
  description?: string | null;
  nameKm?: string | null;
  descriptionKm?: string | null;
};

/**
 * The Khmer value when there is one and the reader asked for Khmer.
 *
 * A blank or whitespace-only Khmer value counts as absent: an empty string in
 * the database must never blank out a page. This is the single decision point,
 * so the menu, the hero and the branch tiles all agree.
 */
export function localized(lang: Lang, english: string, khmer?: string | null): string {
  if (lang !== 'km') return english;
  const value = khmer?.trim();
  return value ? value : english;
}

/**
 * The Khmer name when it exists, the English one otherwise.
 *
 * A blank or whitespace-only Khmer value counts as absent: an empty string in
 * the database must never blank out a dish. This is the single place the menu
 * decides, so the list, the product sheet and the cart all agree.
 */
export function localizedName(item: Localizable, lang: Lang): string {
  return localized(lang, item.name, item.nameKm);
}

/** As `localizedName`, for the one-line description under it. */
export function localizedDescription(item: Localizable, lang: Lang): string {
  const english = item.description ?? '';
  if (lang !== 'km') return english;
  const khmer = item.descriptionKm?.trim();
  return khmer ? khmer : english;
}
