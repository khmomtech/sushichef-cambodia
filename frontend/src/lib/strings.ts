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
      'Sushi, rolls and warm dishes across five Phnom Penh branches.',
    footerExplore: 'Explore',
    footerOrders: 'Orders',
    footerPrivacy: 'Privacy policy',
    footerDeleteAccount: 'Delete your account',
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
      "Five kitchens in Phnom Penh. Addresses, phone numbers and hours come straight from the restaurant's records.",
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
    // Cart
    cartEyebrow: 'Your selection',
    cartTitle: 'Your cart.',
    cartEmptyNote: 'Nothing in the cart yet.',
    cartEmptyTitle: 'Your cart is empty',
    cartEmptyBody: 'Browse the live menu and add a dish to see the totals here.',
    exploreMenu: 'Explore menu',
    cartMeta: '{count} items · totals update as you change quantities.',
    cartMetaOne: '1 item · totals update as you change quantities.',
    cartHint: "Prices come from the kitchen's menu. Delivery and tax are calculated at checkout.",
    orderSummary: 'Order summary',
    subtotal: 'Subtotal',
    deliveryFee: 'Delivery fee',
    tax: 'Tax (8%)',
    total: 'Total',
    proceedCheckout: 'Proceed to checkout',
    continueShopping: 'Continue shopping',
    decreaseQty: 'Decrease {name} quantity',
    increaseQty: 'Increase {name} quantity',
    quantityOf: '{name} quantity',
    removeItem: 'Remove {name}',
    // Checkout
    checkoutEyebrow: 'One last look',
    checkoutTitle: 'Checkout.',
    loadingMoment: 'One moment…',
    nothingCheckout: 'Nothing to check out',
    addDishFirst: 'Add a dish from the menu first.',
    confirmed: 'Confirmed',
    orderPlacedTitle: 'Order {code}.',
    kitchenHasIt: 'The kitchen has it. Follow the status under Orders.',
    whatHappensNext: 'What happens next',
    trackOrder: 'Track this order',
    keepBrowsing: 'Keep browsing',
    signInToOrder: 'Sign in to place the order.',
    signInBody: 'We text a one-time code to your phone; no password to remember.',
    signIn: 'Sign in',
    howYouWantIt: 'How you want it',
    delivery: 'Delivery',
    pickup: 'Pickup',
    deliverySub: 'To your address in Phnom Penh',
    pickupSub: 'Collect at the branch',
    branch: 'Branch',
    closedNow: 'closed now',
    yourDetails: 'Your details',
    fullName: 'Full name',
    phone: 'Phone',
    deliveryAddress: 'Delivery address',
    noteForKitchen: 'Note for the kitchen (optional)',
    estimateNote: 'Estimate — the kitchen confirms the final total with the order.',
    placing: 'Placing…',
    placeOrder: 'Place order',
    signInToOrderButton: 'Sign in to order',
    checkoutMetaDelivery: '{count} items · pay in cash on delivery.',
    checkoutMetaPickup: '{count} items · pay in cash on collection.',
    checkoutMetaOne: '1 item',
    riderNote: 'We prepare your order, then a rider brings it to the address you gave.',
    collectNote: 'Collect from {store} — show the code {code} at the counter.',
    payCashOn: 'Pay in cash on {how}. Nothing was charged online.',
    onDelivery: 'delivery',
    onCollection: 'collection',
    chargedBy: 'Charged by {store} · {mode}',
    orderFailed: 'The order could not be placed.',
    // Checkout errors, keyed by API error code
    errorStoreClosed: 'That branch is closed right now. Choose another branch or try later.',
    errorInvalidRequest: 'Some details are missing or too long — check the form.',
    errorUnknownStore: 'That branch is no longer available. Reload the page.',
    errorInsufficientBalance: 'The wallet balance is too low for this order.',
    errorNetwork: 'Cannot reach the kitchen. Check your connection and try again.',
    // Dish sheet
    allergensNote: 'Allergens: ask the branch before ordering if you have a restriction.',
    quantity: 'Quantity',
    seeBranchForDetails: 'See the branch for details on this dish.',
    priceAtCounter: 'Price at the counter',
    perItem: 'per item',
    askTheBranchToday: 'ask the branch today',
    decreaseQuantity: 'Decrease quantity',
    increaseQuantity: 'Increase quantity',
    addToCart: 'Add to cart · {count} in cart',
    addedToCart: 'Added to cart ✓',
    notOrderable: 'Not orderable online — ask at the branch',
    // Account and orders
    accountEyebrow: 'Your account',
    signInTitle: 'Sign in.',
    signInIntro: 'Ordering needs a verified phone number. We send a six-digit code — there is no password to remember.',
    signInIntroTelegram: 'Sign in with Telegram. There is no SMS code and no password — Telegram confirms it is you.',
    phoneNumber: 'Phone number',
    sendCode: 'Send code',
    sending: 'Sending…',
    codeSentTo: 'Code sent to {phone}.',
    devCodeNote: 'Development mode: the code is {code}. In production this arrives by SMS and is never shown here.',
    sixDigitCode: 'Six-digit code',
    checking: 'Checking…',
    useDifferentNumber: 'Use a different number',
    or: 'or',
    continueWithTelegram: 'Continue with Telegram',
    waitingForTelegram: 'Waiting for Telegram…',
    telegramNoCode: 'No code to retype — Telegram confirms it is you.',
    openTelegramLink: 'Telegram did not open? Tap here.',
    signOut: 'Sign out',
    accountFallback: 'Account',
    editDetails: 'Edit details',
    name: 'Name',
    notSet: 'Not set',
    notAdded: 'Not added',
    sushiClub: 'Sushi Club',
    pointsCount: '{points} points',
    noPhoneYet: 'No phone number yet',
    save: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    saved: 'Saved.',
    yourOrders: 'Your orders',
    live: 'Live',
    loadingOrders: 'Loading your orders…',
    noOrdersTitle: 'No orders yet',
    noOrdersBody: 'Order something and it will appear here with its status.',
    reorder: 'Reorder',
    cancelOrder: 'Cancel order',
    confirmCancelOrder: 'Cancel this order? Sushi Club points earned on it are taken back.',
    cancelledNotice: 'Order {code} cancelled — points returned.',
    cancelTooLate: 'The kitchen has already started this order, so it can no longer be cancelled.',
    progressOf: 'Progress of {code}',
    closeAccount: 'Close your account',
    closeAccountBody: 'Deleting closes your points and balance and unlinks your phone and Telegram. Past orders stay on file for our records. This cannot be undone.',
    deleteAccount: 'Delete my account',
    confirmDeleteAccount: 'Delete your account? Your points and balance are closed and your phone and Telegram are unlinked. Past orders stay on file. This cannot be undone.',
    // Sign-in errors
    errTelegramTimeout: 'We did not hear from Telegram. Open the chat, press Start, then try again.',
    errTelegramExpired: 'That sign-in link expired. Try “Continue with Telegram” again.',
    errTooManyCodes: 'Too many codes requested for this number. Try again in a few minutes.',
    errOtpUnavailable: 'Phone sign-in is unavailable right now. Use Telegram, or try later.',
    errBadPhone: 'That phone number was not accepted. Use a Cambodian number, e.g. 012 345 678.',
    errTooManyAttempts: 'Too many wrong guesses. Request a new code.',
    errBadCode: 'That code is not right. Check the message and try again.',
    errPhoneTaken: 'That number is already used by another account.',
    errInvalidPhone: 'That is not a Cambodian mobile number, e.g. 012 345 678.',
    errInvalidName: 'Please enter a name.',
    errSaveDetails: 'Could not save those details. Try again.',
    // Order status and progress steps
    statusConfirmed: 'Confirmed',
    statusPreparing: 'In the kitchen',
    statusReady: 'Ready',
    statusDelivering: 'On the way',
    statusCompleted: 'Completed',
    statusCancelled: 'Cancelled',
    wallet: 'Wallet',
    loadingWallet: 'Loading your wallet…',
    loadingRewards: 'Loading rewards…',
    yourCodes: 'Your codes',
    // Home page
    homeBandKicker: 'The menu',
    homeBandTitle1: 'Thought down',
    homeBandTitle2: 'To the detail',
    dishesOnMenu: 'dishes on the menu',
    homeBandBody: 'Dishes across {categories} categories — from sashimi and California rolls to bento, yakitori and sushi cakes. The price on this page is the price the kitchen charges.',
    loadingLiveMenu: 'Loading the live menu…',
    seeMenu: 'See the menu',
    homeEyebrowFavourite: 'Find your favourite',
    homeCraving: 'What are you craving?',
    exploreFullMenu: 'Explore the full menu →',
    fullMenu: 'Full menu',
    menuCategoriesAria: 'Menu categories',
    homeEyebrowLive: 'From the live menu',
    homeFavourites: 'A few favourites to explore',
    seeAllDishes: 'See all {count} dishes →',
    homeEyebrowHow: 'However you like it',
    homeYourWay: 'Sushi Chef, your way',
    dineIn: 'Dine in',
    deliveryBody: 'Within Phnom Penh. The delivery fee and the total are shown before you confirm — nothing is added afterwards.',
    dineInBody: '{branches} branches, open 11:00–22:00. Last order is 30 minutes before closing.',
    pickupBody: 'Order ahead in the app and collect from the branch you choose. Pickup is free.',
    homeEyebrowRestaurant: 'Our restaurant',
    homeStoryTitle1: 'Good food.',
    homeStoryTitle2: 'A place to connect.',
    homeStoryBody: 'Sushi Chef serves Japanese cuisine in Phnom Penh. From sashimi and California rolls to bento and something warm on the side — made to order, at the branch nearest you.',
    findNextVisit: 'Find your next visit →',
    hungryYet: 'Hungry yet?',
    orderNow: 'Order now',
    // Our story
    aboutTitle1: 'Good food, made',
    aboutTitle2: 'To order',
    aboutIntro: 'Japanese cooking in Phnom Penh — sushi, rolls, and something warm on the side.',
    aboutBody1: 'Sushi Chef serves Japanese cuisine across Phnom Penh. From sashimi and California rolls to bento and yakitori, dishes are prepared to order at the branch nearest you.',
    aboutBody2: 'The menu on this site is the menu the kitchen works from: prices, availability and categories are read from the same records the staff edit. When a dish runs out it disappears here too, rather than sitting on the site as an order nobody can fill.',
    aboutBody3: 'Order for delivery inside the city, or order ahead and collect from a branch — pay in cash when it arrives.',
    factDishes: 'Dishes on the menu',
    factCategories: 'Categories',
    factBranches: 'Branches in Phnom Penh',
    findBranch: 'Find a branch',
    redeem: 'Redeem',
    redeeming: 'Redeeming…',
    redeemedNotice: 'Redeemed {title} — code {code}. Show it at the counter.',
    pointsShort: '{points} pts',
    needMorePoints: 'Need {points} more',
    errNotEnoughPoints: 'You need more points for that one.',
    walletEmpty: 'No wallet activity yet. Top-ups and payments will appear here.',
    errUnreachable: 'We could not reach the kitchen just now. Refresh to try again.',
    errGenericLoad: 'Something went wrong loading this. Refresh to try again.',
    notFoundEyebrow: 'Page not found',
    notFoundTitle: 'This page moved.',
    notFoundBody: 'The link may be out of date, or the address was mistyped. The menu, the branches and your orders are all one click away.',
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
    footerPrivacy: 'គោលការណ៍ភាពឯកជន',
    footerDeleteAccount: 'លុបគណនី',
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
    // Cart
    cartEyebrow: 'ការជ្រើសរើសរបស់អ្នក',
    cartTitle: 'កន្ត្រករបស់អ្នក។',
    cartEmptyNote: 'មិនទាន់មានអ្វីក្នុងកន្ត្រកទេ។',
    cartEmptyTitle: 'កន្ត្រករបស់អ្នកទទេ',
    cartEmptyBody: 'រកមើលម៉ឺនុយផ្ទាល់ ហើយបន្ថែមម្ហូប ដើម្បីមើលតម្លៃសរុបនៅទីនេះ។',
    exploreMenu: 'រកមើលម៉ឺនុយ',
    cartMeta: '{count} មុខ · តម្លៃសរុបផ្លាស់ប្តូរពេលអ្នកប្តូរចំនួន។',
    cartMetaOne: '1 មុខ · តម្លៃសរុបផ្លាស់ប្តូរពេលអ្នកប្តូរចំនួន។',
    cartHint: 'តម្លៃមកពីម៉ឺនុយផ្ទះបាយ។ ថ្លៃដឹកជញ្ជូន និងពន្ធ គណនានៅពេលបង់ប្រាក់។',
    orderSummary: 'សេចក្តីសង្ខេបការបញ្ជាទិញ',
    subtotal: 'សរុបរង',
    deliveryFee: 'ថ្លៃដឹកជញ្ជូន',
    tax: 'ពន្ធ (8%)',
    total: 'សរុប',
    proceedCheckout: 'បន្តទៅបង់ប្រាក់',
    continueShopping: 'បន្តទិញទំនិញ',
    decreaseQty: 'បន្ថយចំនួន {name}',
    increaseQty: 'បន្ថែមចំនួន {name}',
    quantityOf: 'ចំនួន {name}',
    removeItem: 'ដក {name} ចេញ',
    // Checkout
    checkoutEyebrow: 'ក្រឡេកមើលចុងក្រោយ',
    checkoutTitle: 'បង់ប្រាក់។',
    loadingMoment: 'មួយភ្លែត…',
    nothingCheckout: 'គ្មានអ្វីត្រូវបង់ប្រាក់',
    addDishFirst: 'បន្ថែមម្ហូបពីម៉ឺនុយជាមុន។',
    confirmed: 'បានបញ្ជាក់',
    orderPlacedTitle: 'ការបញ្ជាទិញ {code}។',
    kitchenHasIt: 'ផ្ទះបាយបានទទួលហើយ។ តាមដានស្ថានភាពនៅ ការបញ្ជាទិញ។',
    whatHappensNext: 'បន្ទាប់មកយ៉ាងណា',
    trackOrder: 'តាមដានការបញ្ជាទិញនេះ',
    keepBrowsing: 'បន្តរកមើល',
    signInToOrder: 'ចូលដើម្បីបញ្ជាទិញ។',
    signInBody: 'យើងផ្ញើលេខកូដប្រើម្តងទៅទូរស័ព្ទរបស់អ្នក។ មិនចាំបាច់ចងចាំពាក្យសម្ងាត់។',
    signIn: 'ចូល',
    howYouWantIt: 'របៀបដែលអ្នកចង់បាន',
    delivery: 'ដឹកជញ្ជូន',
    pickup: 'មកយក',
    deliverySub: 'ទៅកាន់អាសយដ្ឋានរបស់អ្នកនៅភ្នំពេញ',
    pickupSub: 'មកយកនៅសាខា',
    branch: 'សាខា',
    closedNow: 'បិទឥឡូវ',
    yourDetails: 'ព័ត៌មានរបស់អ្នក',
    fullName: 'ឈ្មោះពេញ',
    phone: 'ទូរស័ព្ទ',
    deliveryAddress: 'អាសយដ្ឋានដឹកជញ្ជូន',
    noteForKitchen: 'សារសម្រាប់ផ្ទះបាយ (ស្រេចចិត្ត)',
    estimateNote: 'ប៉ាន់ស្មាន — ផ្ទះបាយបញ្ជាក់តម្លៃសរុបចុងក្រោយជាមួយការបញ្ជាទិញ។',
    placing: 'កំពុងបញ្ជាទិញ…',
    placeOrder: 'បញ្ជាទិញ',
    signInToOrderButton: 'ចូលដើម្បីបញ្ជាទិញ',
    checkoutMetaDelivery: '{count} មុខ · បង់ជាសាច់ប្រាក់ពេលដឹកជញ្ជូន។',
    checkoutMetaPickup: '{count} មុខ · បង់ជាសាច់ប្រាក់ពេលមកយក។',
    checkoutMetaOne: '1 មុខ',
    riderNote: 'យើងរៀបចំការបញ្ជាទិញរបស់អ្នក បន្ទាប់មកអ្នកដឹកជញ្ជូននឹងនាំវាទៅអាសយដ្ឋានដែលអ្នកបានផ្ដល់។',
    collectNote: 'មកយកនៅ {store} — បង្ហាញលេខកូដ {code} នៅកន្លែងគិតលុយ។',
    payCashOn: 'បង់ជាសាច់ប្រាក់ពេល{how}។ គ្មានការគិតលុយតាមអនឡាញទេ។',
    onDelivery: 'ដឹកជញ្ជូន',
    onCollection: 'មកយក',
    chargedBy: 'គិតលុយដោយ {store} · {mode}',
    orderFailed: 'មិនអាចបញ្ជាទិញបានទេ។',
    // Checkout errors, keyed by API error code
    errorStoreClosed: 'សាខានេះបិទឥឡូវ។ សូមជ្រើសសាខាផ្សេង ឬព្យាយាមម្តងទៀតក្រោយមក។',
    errorInvalidRequest: 'ព័ត៌មានខ្លះខ្វះ ឬវែងពេក — សូមពិនិត្យទម្រង់។',
    errorUnknownStore: 'សាខានោះលែងមានហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។',
    errorInsufficientBalance: 'សមតុល្យកាបូបមិនគ្រប់សម្រាប់ការបញ្ជាទិញនេះទេ។',
    errorNetwork: 'មិនអាចភ្ជាប់ទៅផ្ទះបាយបានទេ។ ពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។',
    // Dish sheet
    allergensNote: 'អាឡែស៊ី៖ សួរសាខាមុនពេលបញ្ជាទិញ ប្រសិនបើអ្នកមានការរឹតបន្តឹងអាហារ។',
    quantity: 'ចំនួន',
    seeBranchForDetails: 'សូមមើលសាខា សម្រាប់ព័ត៌មានលម្អិតអំពីម្ហូបនេះ។',
    priceAtCounter: 'តម្លៃនៅកន្លែងគិតលុយ',
    perItem: 'ក្នុងមួយមុខ',
    askTheBranchToday: 'សួរសាខាថ្ងៃនេះ',
    decreaseQuantity: 'បន្ថយចំនួន',
    increaseQuantity: 'បន្ថែមចំនួន',
    addToCart: 'ដាក់ក្នុងកន្ត្រក · {count} ក្នុងកន្ត្រក',
    addedToCart: 'បានដាក់ក្នុងកន្ត្រក ✓',
    notOrderable: 'មិនអាចបញ្ជាទិញតាមអនឡាញ — សូមសួរនៅសាខា',
    // Account and orders
    accountEyebrow: 'គណនីរបស់អ្នក',
    signInTitle: 'ចូលប្រើ។',
    signInIntro: 'ការបញ្ជាទិញត្រូវការលេខទូរស័ព្ទដែលបានផ្ទៀងផ្ទាត់។ យើងផ្ញើលេខកូដប្រាំមួយខ្ទង់ — មិនចាំបាច់ចងចាំពាក្យសម្ងាត់ទេ។',
    signInIntroTelegram: 'ចូលប្រើដោយ Telegram។ គ្មានលេខកូដ SMS និងគ្មានពាក្យសម្ងាត់ — Telegram បញ្ជាក់ថាជាអ្នក។',
    phoneNumber: 'លេខទូរស័ព្ទ',
    sendCode: 'ផ្ញើលេខកូដ',
    sending: 'កំពុងផ្ញើ…',
    codeSentTo: 'បានផ្ញើលេខកូដទៅ {phone}។',
    devCodeNote: 'ទម្រង់អភិវឌ្ឍន៍៖ លេខកូដគឺ {code}។ នៅពេលដំណើរការពិត វាមកតាមសារ SMS ហើយមិនបង្ហាញនៅទីនេះទេ។',
    sixDigitCode: 'លេខកូដប្រាំមួយខ្ទង់',
    checking: 'កំពុងពិនិត្យ…',
    useDifferentNumber: 'ប្រើលេខផ្សេង',
    or: 'ឬ',
    continueWithTelegram: 'បន្តជាមួយ Telegram',
    waitingForTelegram: 'កំពុងរង់ចាំ Telegram…',
    telegramNoCode: 'មិនចាំបាច់វាយលេខកូដទេ — Telegram បញ្ជាក់ថាជាអ្នក។',
    openTelegramLink: 'Telegram មិនបើកទេ? ចុចទីនេះ។',
    signOut: 'ចាកចេញ',
    accountFallback: 'គណនី',
    editDetails: 'កែព័ត៌មាន',
    name: 'ឈ្មោះ',
    notSet: 'មិនបានកំណត់',
    notAdded: 'មិនបានបន្ថែម',
    sushiClub: 'ក្លឹបស៊ូស៊ី',
    pointsCount: '{points} ពិន្ទុ',
    noPhoneYet: 'មិនទាន់មានលេខទូរស័ព្ទទេ',
    save: 'រក្សាទុក',
    saving: 'កំពុងរក្សាទុក…',
    cancel: 'បោះបង់',
    saved: 'បានរក្សាទុក។',
    yourOrders: 'ការបញ្ជាទិញរបស់អ្នក',
    live: 'ផ្ទាល់',
    loadingOrders: 'កំពុងទាញយកការបញ្ជាទិញ…',
    noOrdersTitle: 'មិនទាន់មានការបញ្ជាទិញទេ',
    noOrdersBody: 'បញ្ជាទិញអ្វីមួយ ហើយវានឹងបង្ហាញនៅទីនេះជាមួយស្ថានភាព។',
    reorder: 'បញ្ជាទិញម្តងទៀត',
    cancelOrder: 'លុបការបញ្ជាទិញ',
    confirmCancelOrder: 'លុបការបញ្ជាទិញនេះ? ពិន្ទុ Sushi Club ដែលបានពីការបញ្ជាទិញនេះ នឹងត្រូវដកវិញ។',
    cancelledNotice: 'ការបញ្ជាទិញ {code} ត្រូវបានលុប — ពិន្ទុត្រូវបានដកវិញ។',
    cancelTooLate: 'ផ្ទះបាយបានចាប់ផ្តើមការបញ្ជាទិញនេះហើយ ដូច្នេះមិនអាចលុបបានទេ។',
    progressOf: 'ដំណើរការនៃ {code}',
    closeAccount: 'បិទគណនីរបស់អ្នក',
    closeAccountBody: 'ការលុបនឹងបិទពិន្ទុ និងសមតុល្យរបស់អ្នក ហើយផ្ដាច់លេខទូរស័ព្ទ និង Telegram។ ការបញ្ជាទិញចាស់ៗនៅរក្សាទុកសម្រាប់កំណត់ត្រា។ មិនអាចត្រឡប់វិញបានទេ។',
    deleteAccount: 'លុបគណនីរបស់ខ្ញុំ',
    confirmDeleteAccount: 'លុបគណនីរបស់អ្នក? ពិន្ទុ និងសមតុល្យនឹងត្រូវបិទ ហើយលេខទូរស័ព្ទ និង Telegram នឹងត្រូវផ្ដាច់។ ការបញ្ជាទិញចាស់ៗនៅរក្សាទុក។ មិនអាចត្រឡប់វិញបានទេ។',
    // Sign-in errors
    errTelegramTimeout: 'យើងមិនបានទទួលសារពី Telegram ទេ។ បើកការសន្ទនា ចុច Start ហើយព្យាយាមម្តងទៀត។',
    errTelegramExpired: 'តំណចូលនោះផុតកំណត់ហើយ។ សូមចុច “បន្តជាមួយ Telegram” ម្តងទៀត។',
    errTooManyCodes: 'បានស្នើលេខកូដច្រើនពេកសម្រាប់លេខនេះ។ ព្យាយាមម្តងទៀតក្នុងរយៈពេលប៉ុន្មាននាទី។',
    errOtpUnavailable: 'ការចូលដោយទូរស័ព្ទមិនអាចប្រើបានឥឡូវទេ។ ប្រើ Telegram ឬព្យាយាមក្រោយមក។',
    errBadPhone: 'លេខទូរស័ព្ទនេះមិនត្រូវបានទទួលយកទេ។ សូមប្រើលេខកម្ពុជា ឧ. 012 345 678។',
    errTooManyAttempts: 'ព្យាយាមខុសច្រើនពេក។ សូមស្នើលេខកូដថ្មី។',
    errBadCode: 'លេខកូដនេះមិនត្រឹមត្រូវទេ។ ពិនិត្យសារ ហើយព្យាយាមម្តងទៀត។',
    errPhoneTaken: 'លេខនេះត្រូវបានប្រើដោយគណនីផ្សេងហើយ។',
    errInvalidPhone: 'នេះមិនមែនជាលេខទូរស័ព្ទកម្ពុជាទេ ឧ. 012 345 678។',
    errInvalidName: 'សូមបញ្ចូលឈ្មោះ។',
    errSaveDetails: 'មិនអាចរក្សាទុកព័ត៌មាននោះបានទេ។ ព្យាយាមម្តងទៀត។',
    // Order status and progress steps
    statusConfirmed: 'បានបញ្ជាក់',
    statusPreparing: 'នៅក្នុងផ្ទះបាយ',
    statusReady: 'រួចរាល់',
    statusDelivering: 'កំពុងដឹក',
    statusCompleted: 'បានបញ្ចប់',
    statusCancelled: 'បានបោះបង់',
    wallet: 'កាបូប',
    loadingWallet: 'កំពុងទាញយកកាបូប…',
    loadingRewards: 'កំពុងទាញយករង្វាន់…',
    yourCodes: 'លេខកូដរបស់អ្នក',
    // Home page
    homeBandKicker: 'ម៉ឺនុយ',
    homeBandTitle1: 'គិតលម្អិត',
    homeBandTitle2: 'ដល់កម្រិតលម្អិត',
    dishesOnMenu: 'មុខម្ហូបក្នុងម៉ឺនុយ',
    homeBandBody: 'មុខម្ហូបក្នុង {categories} ប្រភេទ — ពីសាស៊ីមិ និង California Roll ដល់ បេនតូ យ៉ាគីតូរី និងនំស៊ូស៊ី។ តម្លៃនៅទំព័រនេះ គឺតម្លៃដែលផ្ទះបាយគិតលុយ។',
    loadingLiveMenu: 'កំពុងទាញយកម៉ឺនុយផ្ទាល់…',
    seeMenu: 'មើលម៉ឺនុយ',
    homeEyebrowFavourite: 'រកមុខម្ហូបដែលអ្នកចូលចិត្ត',
    homeCraving: 'តើអ្នកចង់ញ៉ាំអ្វី?',
    exploreFullMenu: 'រកមើលម៉ឺនុយពេញ →',
    fullMenu: 'ម៉ឺនុយពេញ',
    menuCategoriesAria: 'ប្រភេទម្ហូប',
    homeEyebrowLive: 'ពីម៉ឺនុយផ្ទាល់',
    homeFavourites: 'មុខម្ហូបពេញនិយមមួយចំនួន',
    seeAllDishes: 'មើលម្ហូបទាំង {count} →',
    homeEyebrowHow: 'តាមចិត្តអ្នក',
    homeYourWay: 'Sushi Chef តាមរបៀបរបស់អ្នក',
    dineIn: 'ញ៉ាំនៅហាង',
    deliveryBody: 'ក្នុងភ្នំពេញ។ ថ្លៃដឹកជញ្ជូន និងតម្លៃសរុបបង្ហាញមុនពេលអ្នកបញ្ជាក់ — គ្មានការបន្ថែមក្រោយមកទេ។',
    dineInBody: 'សាខា {branches} បើក 11:00–22:00។ ការបញ្ជាទិញចុងក្រោយ 30 នាទីមុនពេលបិទ។',
    pickupBody: 'បញ្ជាទិញមុនតាមកម្មវិធី ហើយមកយកនៅសាខាដែលអ្នករើស។ ការមកយកគឺឥតគិតថ្លៃ។',
    homeEyebrowRestaurant: 'ភោជនីយដ្ឋានរបស់យើង',
    homeStoryTitle1: 'ម្ហូបឆ្ងាញ់។',
    homeStoryTitle2: 'កន្លែងសម្រាប់ជួបជុំ។',
    homeStoryBody: 'Sushi Chef បម្រើម្ហូបជប៉ុននៅភ្នំពេញ។ ពីសាស៊ីមិ និង California Roll ដល់ បេនតូ និងម្ហូបក្តៅៗ — ធ្វើតាមការកុម្ម៉ង់ នៅសាខាជិតអ្នកបំផុត។',
    findNextVisit: 'រកដំណើរទៅលេងបន្ទាប់ →',
    hungryYet: 'ឃ្លានហើយមែនទេ?',
    orderNow: 'កុម្ម៉ង់ឥឡូវ',
    // Our story
    aboutTitle1: 'ម្ហូបឆ្ងាញ់ ធ្វើតាម',
    aboutTitle2: 'ការកុម្ម៉ង់',
    aboutIntro: 'ម្ហូបជប៉ុននៅភ្នំពេញ — ស៊ូស៊ី រមៀល និងម្ហូបក្តៅៗបន្ថែម។',
    aboutBody1: 'Sushi Chef បម្រើម្ហូបជប៉ុនទូទាំងភ្នំពេញ។ ពីសាស៊ីមិ និង California Roll ដល់ បេនតូ និងយ៉ាគីតូរី ម្ហូបត្រូវបានធ្វើតាមការកុម្ម៉ង់ នៅសាខាជិតអ្នកបំផុត។',
    aboutBody2: 'ម៉ឺនុយនៅលើគេហទំព័រនេះ គឺជាម៉ឺនុយដែលផ្ទះបាយកំពុងប្រើ៖ តម្លៃ ភាពអាចរកបាន និងប្រភេទ អានចេញពីកំណត់ត្រាដូចគ្នាដែលបុគ្គលិកកែ។ ពេលម្ហូបអស់ វាក៏បាត់ពីទីនេះដែរ ជាជាងបន្តបង្ហាញជាការបញ្ជាទិញដែលមិនអាចបំពេញបាន។',
    aboutBody3: 'កុម្ម៉ង់សម្រាប់ដឹកជញ្ជូនក្នុងទីក្រុង ឬកុម្ម៉ង់មុន ហើយមកយកនៅសាខា — បង់ជាសាច់ប្រាក់ពេលទទួលបាន។',
    factDishes: 'មុខម្ហូបក្នុងម៉ឺនុយ',
    factCategories: 'ប្រភេទម្ហូប',
    factBranches: 'សាខានៅភ្នំពេញ',
    findBranch: 'រកសាខា',
    redeem: 'ប្តូររង្វាន់',
    redeeming: 'កំពុងប្តូរ…',
    redeemedNotice: 'បានប្តូរ {title} — លេខកូដ {code}។ បង្ហាញវានៅកន្លែងគិតលុយ។',
    pointsShort: '{points} ពិន្ទុ',
    needMorePoints: 'ត្រូវការបន្ថែម {points} ពិន្ទុ',
    errNotEnoughPoints: 'អ្នកត្រូវការពិន្ទុបន្ថែមសម្រាប់រង្វាន់នេះ។',
    walletEmpty: 'មិនទាន់មានចលនាកាបូបទេ។ ការបញ្ចូលទឹកប្រាក់ និងការបង់ប្រាក់នឹងបង្ហាញនៅទីនេះ។',
    errUnreachable: 'យើងមិនអាចភ្ជាប់ទៅផ្ទះបាយបានឥឡូវទេ។ ផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។',
    errGenericLoad: 'មានបញ្ហាក្នុងការទាញយកទិន្នន័យ។ ផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។',
    notFoundEyebrow: 'រកមិនឃើញទំព័រ',
    notFoundTitle: 'ទំព័រនេះបានផ្លាស់ទី។',
    notFoundBody: 'តំណអាចចាស់ ឬអាសយដ្ឋានវាយខុស។ ម៉ឺនុយ សាខា និងការបញ្ជាទិញរបស់អ្នក នៅចម្ងាយតែមួយចុចប៉ុណ្ណោះ។',
  },
} as const satisfies Record<Lang, Record<string, string>>;

/** Every key the UI may ask for, derived from the English dictionary. */
export type StringKey = keyof typeof STRINGS.en;

/** The name of each language, written in itself — never translated. */
export const LANG_LABEL: Record<Lang, string> = { en: 'English', km: 'ខ្មែរ' };

/**
 * Locale for `toLocaleString`, so a Khmer page formats dates in Khmer.
 *
 * `undefined` keeps the browser locale, which is right for English (a visitor
 * reading English expects their own date order). Khmer gets `km-KH` explicitly.
 */
export const dateLocale = (lang: Lang): string | undefined => (lang === 'km' ? 'km-KH' : undefined);

/** Khmer month names, for browsers whose ICU data omits Khmer. */
const KHMER_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];

/**
 * An order date the way the reader's language writes it: `Dec 6, 13:06` or
 * `6 ធ្នូ 13:06`.
 *
 * Android WebViews and smaller Chromium builds ship without Khmer ICU data —
 * `Intl` silently answers in English there — so Khmer falls back to a month
 * table of its own rather than mixing “Dec” into a Khmer sentence.
 */
export function formatDateTime(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (lang === 'km') {
    if (Intl.DateTimeFormat.supportedLocalesOf(['km-KH']).length) {
      return date.toLocaleString('km-KH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    }
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${date.getDate()} ${KHMER_MONTHS[date.getMonth()]} ${hh}:${mm}`;
  }
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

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
