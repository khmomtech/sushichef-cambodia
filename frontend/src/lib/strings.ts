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
  },
} as const satisfies Record<Lang, Record<string, string>>;

/** Every key the UI may ask for, derived from the English dictionary. */
export type StringKey = keyof typeof STRINGS.en;

/** The name of each language, written in itself — never translated. */
export const LANG_LABEL: Record<Lang, string> = { en: 'English', km: 'ខ្មែរ' };
