import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The two languages the shop actually speaks.
///
/// Ordered so `Lang.values.first` is the default: an app that has never been
/// asked a language question shows English, which is what every string in this
/// file was written in first.
enum Lang {
  en('en', 'English'),
  km('km', 'ខ្មែរ');

  const Lang(this.code, this.label);

  /// BCP-47 code. Also the value stored on disk and the `Locale` handed to
  /// `MaterialApp`, so there is one spelling of "Khmer" everywhere.
  final String code;

  /// How the language names itself in the picker.
  final String label;

  static Lang fromCode(String? code) {
    for (final lang in Lang.values) {
      if (lang.code == code) return lang;
    }
    return Lang.en;
  }
}

/// Every string the app itself says, keyed so the same key can be missing in
/// one language without breaking the other.
///
/// Public so `test/i18n_test.dart` can assert that both languages define the
/// same keys — a half-translated screen is worse than an untranslated one.
///
/// Deliberately not ARB/`gen_l10n`: the app has one translator and no plural
/// or gender rules to negotiate, and a const map keeps `flutter test` honest
/// without a codegen step in the build.
const Map<String, Map<Lang, String>> appStrings = {
  // Bottom navigation.
  'nav.home': {Lang.en: 'Home', Lang.km: 'ទំព័រដើម'},
  'nav.menu': {Lang.en: 'Menu', Lang.km: 'ម៉ឺនុយ'},
  'nav.orders': {Lang.en: 'Orders', Lang.km: 'បញ្ជាទិញ'},
  'nav.rewards': {Lang.en: 'Rewards', Lang.km: 'រង្វាន់'},
  'nav.account': {Lang.en: 'Account', Lang.km: 'គណនី'},

  // The offline strip. Says what is known, never that the data is wrong.
  'offline.message': {
    Lang.en: 'Offline — showing what was already loaded.',
    Lang.km: 'ក្រៅបណ្តាញ — បង្ហាញអ្វីដែលបានផ្ទុករួចហើយ។',
  },
  'offline.retry': {Lang.en: 'Retry', Lang.km: 'ព្យាយាមម្តងទៀត'},

  // Menu screen furniture.
  'menu.title': {
    Lang.en: 'FIND YOUR FAVORITE.',
    Lang.km: 'ស្វែងរកម្ហូបដែលអ្នកចូលចិត្ត។',
  },
  'menu.searchHint': {
    Lang.en: 'Try salmon or tempura',
    Lang.km: 'សាកល្បង សាល់ម៉ុន ឬ តេម៉ុង',
  },
  'menu.all': {Lang.en: 'All', Lang.km: 'ទាំងអស់'},
  'menu.added': {
    Lang.en: '{name} added to cart',
    Lang.km: 'បានដាក់ {name} ក្នុងកន្ត្រក',
  },

  // Account.
  'account.title': {Lang.en: 'ACCOUNT', Lang.km: 'គណនី'},
  'account.signInTitle': {
    Lang.en: 'SIGN IN TO ORDER',
    Lang.km: 'ចូលដើម្បីកុម្ម៉ង់',
  },
  'account.signInBody': {
    Lang.en:
        'Use your phone number or Telegram to collect Sushi Club points, keep your wallet, and see your order history.',
    Lang.km:
        'ប្រើលេខទូរសព្ទ ឬ Telegram ដើម្បីប្រមូលពិន្ទុ Sushi Club រក្សាកាបូបរបស់អ្នក និងមើលប្រវត្តិការកុម្ម៉ង់។',
  },
  'account.signIn': {Lang.en: 'Sign in', Lang.km: 'ចូល'},
  'account.language': {Lang.en: 'Language', Lang.km: 'ភាសា'},
  'account.name': {Lang.en: 'Name', Lang.km: 'ឈ្មោះ'},
  'account.notSet': {Lang.en: 'Not set', Lang.km: 'មិនបានកំណត់'},
  'account.notAdded': {Lang.en: 'Not added', Lang.km: 'មិនបានបន្ថែម'},
  'account.savedStore': {Lang.en: 'Saved store', Lang.km: 'សាខាដែលបានរក្សាទុក'},
  'account.orderHistory': {
    Lang.en: 'Order history',
    Lang.km: 'ប្រវត្តិការបញ្ជាទិញ',
  },
  'account.inOrdersTab': {
    Lang.en: 'In the Orders tab',
    Lang.km: 'នៅក្នុងផ្ទាំងបញ្ជាទិញ',
  },
  'account.help': {Lang.en: 'Help', Lang.km: 'ជំនួយ'},
  'account.chatTelegram': {
    Lang.en: 'Chat on Telegram',
    Lang.km: 'ជជែកតាម Telegram',
  },
  // Play requires the store's privacy policy to be reachable *inside* the app
  // too, and the delete-account page spells out what is kept.
  'account.privacy': {Lang.en: 'Privacy policy', Lang.km: 'គោលការណ៍ភាពឯកជន'},
  'account.signOut': {Lang.en: 'Sign out', Lang.km: 'ចាកចេញ'},
  'account.delete': {Lang.en: 'Delete my account', Lang.km: 'លុបគណនីរបស់ខ្ញុំ'},
  'account.decorations': {
    Lang.en: 'Seasonal decorations',
    Lang.km: 'ការតុបតែងតាមរដូវ',
  },
  'account.decorationsHint': {
    Lang.en: 'Festival artwork next to the logo.',
    Lang.km: 'រូបភាពបុណ្យនៅក្បែររូបសញ្ញា។',
  },
  'account.payCode': {
    Lang.en: 'Show payment code',
    Lang.km: 'បង្ហាញកូដបង់ប្រាក់',
  },
  'account.topUp': {Lang.en: 'Top up', Lang.km: 'បញ្ចូលប្រាក់'},
  'account.walletActivity': {Lang.en: 'Wallet activity', Lang.km: 'ចលនាកាបូប'},
  'account.noActivity': {
    Lang.en: 'No wallet activity yet.',
    Lang.km: 'មិនទាន់មានចលនាកាបូបទេ។',
  },

  // Alerts (the header bell).
  'alerts.title': {Lang.en: 'Updates', Lang.km: 'ការជូនដំណឹង'},
  'alerts.empty': {
    Lang.en: 'No updates yet.',
    Lang.km: 'មិនទាន់មានការជូនដំណឹងទេ។',
  },
  'alerts.emptyHint': {
    Lang.en: 'Status changes for your orders will appear here.',
    Lang.km: 'ការផ្លាស់ប្តូរស្ថានភាពនៃការបញ្ជាទិញរបស់អ្នកនឹងបង្ហាញនៅទីនេះ។',
  },
  'alerts.clearAll': {Lang.en: 'Clear all', Lang.km: 'សម្អាតទាំងអស់'},
  'alerts.today': {Lang.en: 'Today', Lang.km: 'ថ្ងៃនេះ'},
  'alerts.yesterday': {Lang.en: 'Yesterday', Lang.km: 'ម្សិលមិញ'},
  'alerts.openFailed': {
    Lang.en: 'Could not open that order.',
    Lang.km: 'មិនអាចបើកការបញ្ជាទិញនោះបានទេ។',
  },

  // Home. The first screen a customer sees, so it is the one place a stray
  // English sentence does the most damage.
  'home.member': {Lang.en: 'SUSHI CLUB MEMBER', Lang.km: 'សមាជិក SUSHI CLUB'},
  'home.welcome': {Lang.en: 'WELCOME', Lang.km: 'សូមស្វាគមន៍'},
  // The BROWN-style header carries a quiet tier line over the member label.
  'home.tier': {Lang.en: 'MEMBERSHIP', Lang.km: 'កម្រិតសមាជិក'},
  'home.memberTitle': {
    Lang.en: 'Sushi Chef Member',
    Lang.km: 'សមាជិក Sushi Chef',
  },
  'home.greeting': {Lang.en: 'Hello, {name}.', Lang.km: 'សួស្តី {name}។'},
  'home.craving': {
    Lang.en: 'What are you craving today?',
    Lang.km: 'ថ្ងៃនេះអ្នកចង់ញ៉ាំអ្វី?',
  },
  'home.pitch': {
    Lang.en:
        'Fresh sushi, rolls and warm Japanese dishes across Phnom Penh. Order now and collect, or have it delivered.',
    Lang.km:
        'ស៊ូស៊ីស្រស់ ស៊ូស៊ីរមូរ និងម្ហូបជប៉ុនក្តៅៗ នៅភ្នំពេញ។ កុម្ម៉ង់ឥឡូវ ហើយមកយក ឬដឹកជូន។',
  },
  'home.photoCaption': {
    Lang.en: 'Brand photo · not a photo of an order placed here.',
    Lang.km: 'រូបភាពពាណិជ្ជសញ្ញា · មិនមែនរូបភាពនៃការបញ្ជាទិញនៅទីនេះទេ។',
  },
  'home.switchToPickup': {Lang.en: 'Switch to pickup', Lang.km: 'ប្តូរទៅមកយក'},
  'home.chooseDelivery': {
    Lang.en: 'Choose delivery',
    Lang.km: 'ជ្រើសរើសដឹកជញ្ជូន',
  },
  'home.chefPicks': {Lang.en: "Chef's picks", Lang.km: 'ជម្រើសចុងភៅ'},
  'home.viewMenu': {Lang.en: 'View menu', Lang.km: 'មើលម៉ឺនុយ'},
  'home.menuUnavailable': {
    Lang.en: 'Menu unavailable. Is the API running?',
    Lang.km: 'ម៉ឺនុយមិនអាចប្រើបាន។ តើ API កំពុងដំណើរការ?',
  },
  'home.orderAgain': {
    Lang.en: 'Order your favorites again',
    Lang.km: 'បញ្ជាទិញម្ហូបដែលអ្នកចូលចិត្តម្តងទៀត',
  },
  'home.storesFailed': {
    Lang.en: 'Could not load stores. Check your connection and try again.',
    Lang.km: 'មិនអាចផ្ទុកសាខាបានទេ។ ពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។',
  },
  'home.chooseStore': {Lang.en: 'CHOOSE A STORE', Lang.km: 'ជ្រើសរើសសាខា'},
  'home.branchUnavailable': {
    Lang.en: 'Branch unavailable',
    Lang.km: 'សាខាមិនអាចប្រើបាន',
  },
  'home.change': {Lang.en: 'Change', Lang.km: 'ប្តូរ'},
  'home.orderMeta': {
    Lang.en: '{code} · {mode} at {store}',
    Lang.km: '{code} · {mode} នៅ {store}',
  },
  'home.details': {Lang.en: 'Details', Lang.km: 'ព័ត៌មានលម្អិត'},
  'home.orderNow': {Lang.en: 'Order now', Lang.km: 'កុម្ម៉ង់ឥឡូវ'},
  'home.exploreMenu': {Lang.en: 'Explore menu', Lang.km: 'រកមើលម៉ឺនុយ'},
  'home.goldUnlocked': {
    Lang.en: 'Gold tier unlocked — enjoy member pricing.',
    Lang.km: 'អ្នកបានឡើងថ្នាក់ Gold — រីករាយជាមួយតម្លៃសមាជិក។',
  },
  'home.goldProgress': {
    Lang.en: 'Collect {count} more points for Gold tier.',
    Lang.km: 'ប្រមូលពិន្ទុ {count} ទៀតដើម្បីឡើងថ្នាក់ Gold។',
  },
  'home.balance': {Lang.en: 'Balance', Lang.km: 'សមតុល្យ'},

  // Sign-in. The screen a returning customer meets first if their session
  // expired, so its errors matter as much as its buttons.
  'login.errTelegram': {
    Lang.en: 'Could not open Telegram. Install Telegram, then try again.',
    Lang.km: 'មិនអាចបើក Telegram បានទេ។ សូមដំឡើង Telegram រួចព្យាយាមម្តងទៀត។',
  },
  'login.errInvalidPhone': {
    Lang.en: 'Enter a valid Cambodian phone number.',
    Lang.km: 'សូមបញ្ចូលលេខទូរសព្ទកម្ពុជាត្រឹមត្រូវ។',
  },
  'login.errTooManyRequests': {
    Lang.en:
        'Too many codes requested. Please wait a few minutes and try again.',
    Lang.km: 'បានស្នើកូដច្រើនពេក។ សូមរង់ចាំពីរបីនាទី ហើយព្យាយាមម្តងទៀត។',
  },
  'login.errOtpUnavailable': {
    Lang.en: 'Phone sign-in is unavailable right now. Please try again later.',
    Lang.km:
        'ការចូលដោយលេខទូរសព្ទមិនអាចប្រើបានទេឥឡូវនេះ។ សូមព្យាយាមម្តងទៀតនៅពេលក្រោយ។',
  },
  'login.errOtpUseTelegram': {
    Lang.en:
        'Phone sign-in is unavailable right now. Use Telegram, or try later.',
    Lang.km:
        'ការចូលដោយលេខទូរសព្ទមិនអាចប្រើបានទេឥឡូវនេះ។ សូមប្រើ Telegram ឬព្យាយាមនៅពេលក្រោយ។',
  },
  'login.errInvalidCode': {
    Lang.en: 'That code is wrong or expired.',
    Lang.km: 'កូដនោះខុស ឬផុតកំណត់។',
  },
  'login.errTooManyAttempts': {
    Lang.en: 'Too many wrong attempts. Send a new code to continue.',
    Lang.km: 'ព្យាយាមខុសច្រើនពេក។ សូមផ្ញើកូដថ្មីដើម្បីបន្ត។',
  },
  'login.enterCode': {Lang.en: 'Enter your code', Lang.km: 'បញ្ចូលកូដរបស់អ្នក'},
  'login.whatNumber': {
    Lang.en: 'What is your number?',
    Lang.km: 'លេខទូរសព្ទរបស់អ្នកជាអ្វី?',
  },
  'login.codeSent': {
    Lang.en: 'We sent a 6-digit code to {phone}.',
    Lang.km: 'យើងបានផ្ញើកូដ ៦ ខ្ទង់ទៅ {phone}។',
  },
  'login.phonePitch': {
    Lang.en: 'We use your number to find your account, points and wallet.',
    Lang.km: 'យើងប្រើលេខរបស់អ្នកដើម្បីរកគណនី ពិន្ទុ និងកាបូបរបស់អ្នក។',
  },
  'login.code': {Lang.en: 'Verification code', Lang.km: 'កូដផ្ទៀងផ្ទាត់'},
  'login.codeField': {
    Lang.en: 'Verification code, six digits',
    Lang.km: 'កូដផ្ទៀងផ្ទាត់ ៦ ខ្ទង់',
  },
  'login.devMode': {
    Lang.en: 'Development mode — code pre-filled for you.',
    Lang.km: 'របៀបអភិវឌ្ឍន៍ — កូដបានបំពេញជាស្រេច។',
  },
  'login.verify': {
    Lang.en: 'Verify and continue',
    Lang.km: 'ផ្ទៀងផ្ទាត់ និងបន្ត',
  },
  'login.sendCode': {Lang.en: 'Send code', Lang.km: 'ផ្ញើកូដ'},
  'login.differentNumber': {
    Lang.en: 'Use a different number',
    Lang.km: 'ប្រើលេខផ្សេង',
  },
  'login.or': {Lang.en: 'or', Lang.km: 'ឬ'},
  'login.withTelegram': {
    Lang.en: 'Continue with Telegram',
    Lang.km: 'បន្តជាមួយ Telegram',
  },
  'login.telegramWaiting': {
    Lang.en: 'Waiting for Telegram… press Start in the chat.',
    Lang.km: 'កំពុងរង់ចាំ Telegram… សូមចុច Start ក្នុងការសន្ទនា។',
  },
  'login.cancel': {Lang.en: 'Cancel', Lang.km: 'បោះបង់'},
  'login.unavailable': {
    Lang.en: 'Sign-in is temporarily unavailable. Please try again later.',
    Lang.km: 'ការចូលមិនអាចប្រើបានទេឥឡូវនេះ។ សូមព្យាយាមម្តងទៀតនៅពេលក្រោយ។',
  },

  // Rewards.
  'rewards.unlocked': {Lang.en: 'Reward unlocked', Lang.km: 'បានបើករង្វាន់'},
  'rewards.showCode': {
    Lang.en: 'Show this code at the counter.',
    Lang.km: 'បង្ហាញកូដនេះនៅបញ្ជរ។',
  },
  'rewards.done': {Lang.en: 'Done', Lang.km: 'រួចរាល់'},
  'rewards.joinTitle': {
    Lang.en: 'Join Sushi Club',
    Lang.km: 'ចូលរួម Sushi Club',
  },
  'rewards.joinBody': {
    Lang.en:
        'Sign in from the Account tab to collect points and redeem rewards.',
    Lang.km: 'ចូលពីផ្ទាំងគណនី ដើម្បីប្រមូលពិន្ទុ និងប្តូររង្វាន់។',
  },
  'rewards.unavailable': {
    Lang.en: 'Rewards unavailable',
    Lang.km: 'រង្វាន់មិនអាចប្រើបាន',
  },
  'rewards.unknown': {Lang.en: 'Unknown error', Lang.km: 'មានបញ្ហាមិនស្គាល់'},
  'rewards.pitch': {
    Lang.en: 'Collect a point for every dollar. Redeem for sushi.',
    Lang.km: 'ប្រមូលពិន្ទុ ១ សម្រាប់រាល់ដុល្លារ។ ប្តូរយកស៊ូស៊ី។',
  },
  'rewards.redeemHeader': {
    Lang.en: 'Redeem your points',
    Lang.km: 'ប្តូរពិន្ទុរបស់អ្នក',
  },
  'rewards.codesHeader': {
    Lang.en: 'Your reward codes',
    Lang.km: 'កូដរង្វាន់របស់អ្នក',
  },
  'rewards.points': {Lang.en: 'points', Lang.km: 'ពិន្ទុ'},
  'rewards.cashBalance': {
    Lang.en: 'Cash balance',
    Lang.km: 'សមតុល្យសាច់ប្រាក់',
  },
  'rewards.redeem': {Lang.en: 'Redeem', Lang.km: 'ប្តូរ'},

  // Branches.
  'branches.title': {Lang.en: 'Our branches', Lang.km: 'សាខារបស់យើង'},
  'branches.open': {Lang.en: 'Open now', Lang.km: 'បើកឥឡូវ'},
  'branches.closed': {Lang.en: 'Closed', Lang.km: 'បិទ'},
  'branches.call': {Lang.en: 'Call', Lang.km: 'ទូរសព្ទ'},
  'branches.directions': {Lang.en: 'Directions', Lang.km: 'ផ្លូវទៅ'},
  'branches.orderHere': {Lang.en: 'Order here', Lang.km: 'កុម្ម៉ង់នៅទីនេះ'},
  'branches.all': {Lang.en: 'All branches', Lang.km: 'សាខាទាំងអស់'},
  'branches.error': {
    Lang.en: 'Could not load the branches.',
    Lang.km: 'មិនអាចផ្ទុកសាខាបានទេ។',
  },
  'branches.callFailed': {
    Lang.en: 'Could not open the dialler.',
    Lang.km: 'មិនអាចបើកកម្មវិធីទូរសព្ទបានទេ។',
  },
  'branches.mapFailed': {
    Lang.en: 'Could not open a map for this branch.',
    Lang.km: 'មិនអាចបើកផែនទីសម្រាប់សាខានេះបានទេ។',
  },

  // Units.
  'unit.pieces': {Lang.en: 'pieces', Lang.km: 'ដុំ'},

  // Cart and checkout. These are the words a customer needs to spend money,
  // which is why they came before Home or Rewards.
  'cart.title': {Lang.en: 'Your cart', Lang.km: 'កន្ត្រករបស់អ្នក'},
  'cart.emptyTitle': {
    Lang.en: 'Your cart is empty',
    Lang.km: 'កន្ត្រករបស់អ្នកទទេ',
  },
  'cart.browse': {Lang.en: 'Browse the menu', Lang.km: 'រកមើលម៉ឺនុយ'},
  'cart.continue': {
    Lang.en: 'Continue to checkout · {total}',
    Lang.km: 'បន្តទៅបង់ប្រាក់ · {total}',
  },
  'cart.pickup': {Lang.en: 'Pickup', Lang.km: 'មកយក'},
  'cart.delivery': {Lang.en: 'Delivery', Lang.km: 'ដឹកជញ្ជូន'},
  'cart.pickupAt': {Lang.en: 'Pickup at {store}', Lang.km: 'មកយកនៅ {store}'},
  'cart.deliverFrom': {
    Lang.en: 'Deliver from {store}',
    Lang.km: 'ដឹកពី {store}',
  },
  'cart.subtotal': {Lang.en: 'Subtotal', Lang.km: 'សរុបរង'},
  'cart.deliveryFee': {Lang.en: 'Delivery fee', Lang.km: 'ថ្លៃដឹកជញ្ជូន'},
  'cart.tax': {Lang.en: 'Tax (8%)', Lang.km: 'ពន្ធ (8%)'},
  'cart.total': {Lang.en: 'Total', Lang.km: 'សរុប'},
  'cart.earn': {
    Lang.en: 'Earn {points} Sushi Club points',
    Lang.km: 'ទទួលបាន {points} ពិន្ទុ Sushi Club',
  },
  'cart.pickupDetails': {Lang.en: 'Pickup details', Lang.km: 'ព័ត៌មានមកយក'},
  'cart.deliveryDetails': {
    Lang.en: 'Delivery details',
    Lang.km: 'ព័ត៌មានដឹកជញ្ជូន',
  },
  'cart.fullName': {Lang.en: 'Full name', Lang.km: 'ឈ្មោះពេញ'},
  'cart.phone': {Lang.en: 'Phone', Lang.km: 'លេខទូរសព្ទ'},
  'cart.address': {Lang.en: 'Delivery address', Lang.km: 'អាសយដ្ឋានដឹកជញ្ជូន'},
  'cart.note': {
    Lang.en: 'Note for the kitchen (optional)',
    Lang.km: 'កំណត់សម្គាល់សម្រាប់ផ្ទះបាយ (មិនចាំបាច់)',
  },
  'cart.payBalance': {
    Lang.en: 'Pay from Sushi Club balance',
    Lang.km: 'បង់ពីសមតុល្យ Sushi Club',
  },
  'cart.balance': {Lang.en: 'Balance {amount}', Lang.km: 'សមតុល្យ {amount}'},
  'cart.balanceShort': {
    Lang.en: 'Balance {amount} — not enough for this order',
    Lang.km: 'សមតុល្យ {amount} — មិនគ្រប់សម្រាប់ការបញ្ជាទិញនេះ',
  },
  'cart.timingDelivery': {
    Lang.en: 'Delivery timing will be confirmed by the store.',
    Lang.km: 'ពេលវេលាដឹកជញ្ជូននឹងបញ្ជាក់ដោយហាង។',
  },
  'cart.timingPickup': {
    Lang.en: 'Ready for pickup at {store}.',
    Lang.km: 'រួចរាល់សម្រាប់មកយកនៅ {store}។',
  },
  'cart.placeOrder': {
    Lang.en: 'Place order · {total}',
    Lang.km: 'បញ្ជាទិញ · {total}',
  },
  'cart.needName': {
    Lang.en: 'Please add a name for the order.',
    Lang.km: 'សូមបញ្ចូលឈ្មោះសម្រាប់ការបញ្ជាទិញ។',
  },
  'cart.needPhone': {
    Lang.en: 'Please add a contact phone number.',
    Lang.km: 'សូមបញ្ចូលលេខទូរសព្ទទំនាក់ទំនង។',
  },
  'cart.needAddress': {
    Lang.en: 'Delivery needs an address.',
    Lang.km: 'ការដឹកជញ្ជូនត្រូវការអាសយដ្ឋាន។',
  },
  'cart.needStore': {
    Lang.en: 'Choose a store first.',
    Lang.km: 'សូមជ្រើសរើសសាខាជាមុន។',
  },
  // Why an order was refused. These arrive after the customer has committed, so
  // English here is the worst possible moment to break the language.
  'cart.errInsufficient': {
    Lang.en: 'Not enough balance for this order.',
    Lang.km: 'សមតុល្យមិនគ្រប់សម្រាប់ការបញ្ជាទិញនេះ។',
  },
  'cart.errSoldOut': {
    Lang.en: 'One of the dishes just sold out.',
    Lang.km: 'ម្ហូបមួយក្នុងចំណោមនោះទើបតែអស់។',
  },
  'cart.errPriceOnRequest': {
    Lang.en: 'That dish is priced at the counter — please call the branch.',
    Lang.km: 'ម្ហូបនោះកំណត់តម្លៃនៅបញ្ជរ — សូមទូរសព្ទមកសាខា។',
  },
  'cart.errLastOrder': {
    Lang.en:
        'The kitchen has stopped taking orders for today (last order {time}). Opens {opensAt}.',
    Lang.km:
        'ផ្ទះបាយបានបញ្ឈប់ការទទួលការបញ្ជាទិញសម្រាប់ថ្ងៃនេះ (ការបញ្ជាទិញចុងក្រោយ {time})។ បើក {opensAt}។',
  },
  'cart.errClosed': {
    Lang.en:
        'This branch is closed right now ({opensAt}–{closesAt}). Please order when it opens.',
    Lang.km: 'សាខានេះបិទឥឡូវនេះ ({opensAt}–{closesAt})។ សូមបញ្ជាទិញនៅពេលបើក។',
  },

  'cart.emptyMessage': {
    Lang.en: 'Add something from the menu to get started.',
    Lang.km: 'បន្ថែមអ្វីមួយពីម៉ឺនុយដើម្បីចាប់ផ្តើម។',
  },
  'cart.clear': {Lang.en: 'Clear', Lang.km: 'សម្អាត'},
  // Two English keys because English inflects for the plural and Khmer does
  // not — the alternative is "1 item(s)" in one language or the other.
  'cart.viewOne': {
    Lang.en: 'View cart · {count} item',
    Lang.km: 'មើលកន្ត្រក · {count} មុខ',
  },
  'cart.viewMany': {
    Lang.en: 'View cart · {count} items',
    Lang.km: 'មើលកន្ត្រក · {count} មុខ',
  },

  // Orders.
  'order.detailTitle': {Lang.en: 'YOUR ORDER', Lang.km: 'ការបញ្ជាទិញរបស់អ្នក'},
  'order.deliverTo': {Lang.en: 'Deliver to', Lang.km: 'ដឹកជូនទៅ'},
  'order.pickupOrder': {Lang.en: 'Pickup order', Lang.km: 'ការបញ្ជាទិញមកយក'},
  'order.deliveryOrder': {
    Lang.en: 'Delivery order',
    Lang.km: 'ការបញ្ជាទិញដឹកជញ្ជូន',
  },
  'order.kitchenNote': {
    Lang.en: 'Kitchen note',
    Lang.km: 'កំណត់សម្គាល់ផ្ទះបាយ',
  },
  'order.cancelTitle': {
    Lang.en: 'Cancel this order?',
    Lang.km: 'បោះបង់ការបញ្ជាទិញនេះ?',
  },
  'order.showCode': {
    Lang.en: 'Show this at the counter',
    Lang.km: 'បង្ហាញនេះនៅបញ្ជរ',
  },
  'order.showCodeHint': {
    Lang.en: 'Staff scan it to hand over your order.',
    Lang.km: 'បុគ្គលិកស្កេនវាដើម្បីប្រគល់ការបញ្ជាទិញរបស់អ្នក។',
  },
  'order.cancelledTitle': {
    Lang.en: 'Order cancelled',
    Lang.km: 'បានបោះបង់ការបញ្ជាទិញ',
  },
  'order.followStatus': {
    Lang.en: 'Follow the status below — it updates as your order moves.',
    Lang.km:
        'តាមដានស្ថានភាពខាងក្រោម — វានឹងប្តូរនៅពេលការបញ្ជាទិញរបស់អ្នកផ្លាស់ទី។',
  },

  // Order timeline. Separate from `status.*` because the same status reads
  // differently in the two flows (READY is "Ready for pickup" for pickup and
  // "Packed" for delivery), and each step carries its own hint.
  'flow.collected': {Lang.en: 'Collected', Lang.km: 'បានមកយក'},
  'flow.packed': {Lang.en: 'Packed', Lang.km: 'បានវេចខ្ចប់'},
  'flow.delivered': {Lang.en: 'Delivered', Lang.km: 'បានដឹកជូន'},
  'flow.hint.hasOrder': {
    Lang.en: 'The store has your order.',
    Lang.km: 'ហាងបានទទួលការបញ្ជាទិញរបស់អ្នកហើយ។',
  },
  'flow.hint.rolling': {
    Lang.en: 'Our chefs are rolling it now.',
    Lang.km: 'ចុងភៅរបស់យើងកំពុងធ្វើវាឥឡូវនេះ។',
  },
  'flow.hint.showCode': {
    Lang.en: 'Come to the counter and show your code.',
    Lang.km: 'មកកាន់បញ្ជរ ហើយបង្ហាញកូដរបស់អ្នក។',
  },
  'flow.hint.enjoy': {
    Lang.en: 'Enjoy — thanks for ordering.',
    Lang.km: 'សូមអរគុណសម្រាប់ការបញ្ជាទិញ។',
  },
  'flow.hint.riderWaiting': {
    Lang.en: 'Waiting for the rider.',
    Lang.km: 'កំពុងរង់ចាំអ្នកដឹក។',
  },
  'flow.hint.riderHeading': {
    Lang.en: 'Your rider is heading over.',
    Lang.km: 'អ្នកដឹកកំពុងមករកអ្នក។',
  },
  'home.orderStatus': {
    Lang.en: 'Your order is {status}',
    Lang.km: 'ការបញ្ជាទិញរបស់អ្នកឺ {status}',
  },
  'orders.title': {Lang.en: 'YOUR ORDERS', Lang.km: 'ការបញ្ជាទិញរបស់អ្នក'},
  'orders.retry': {Lang.en: 'Try again', Lang.km: 'ព្យាយាមម្តងទៀត'},
  'orders.active': {Lang.en: 'Active', Lang.km: 'សកម្ម'},
  'orders.past': {Lang.en: 'Past', Lang.km: 'កន្លងមក'},
  'orders.track': {Lang.en: 'Track order', Lang.km: 'តាមដានការបញ្ជាទិញ'},
  'orders.emptyActive': {
    Lang.en: 'Your active orders will show up here.',
    Lang.km: 'ការបញ្ជាទិញសកម្មរបស់អ្នកនឹងបង្ហាញនៅទីនេះ។',
  },
  'orders.emptyActiveTitle': {
    Lang.en: 'Nothing on the way',
    Lang.km: 'គ្មានអ្វីកំពុងមកទេ',
  },
  'orders.emptyPastTitle': {
    Lang.en: 'No past orders',
    Lang.km: 'គ្មានការបញ្ជាទិញកន្លងមក',
  },
  'orders.emptyPastBody': {
    Lang.en: 'Completed orders will collect here for quick reordering.',
    Lang.km:
        'ការបញ្ជាទិញដែលបានបញ្ចប់នឹងប្រមូលនៅទីនេះ ដើម្បីបញ្ជាទិញម្តងទៀតបានយ៉ាងរហ័ស។',
  },
  'orders.reorder': {Lang.en: 'Reorder', Lang.km: 'បញ្ជាទិញម្តងទៀត'},

  // Short status chips in the order list.
  'pill.CONFIRMED': {Lang.en: 'Confirmed', Lang.km: 'បានបញ្ជាក់'},
  'pill.PREPARING': {Lang.en: 'Preparing', Lang.km: 'កំពុងធ្វើ'},
  'pill.READY': {Lang.en: 'Ready', Lang.km: 'រួចរាល់'},
  'pill.DELIVERING': {Lang.en: 'On the way', Lang.km: 'កំពុងដឹក'},
  'pill.COMPLETED': {Lang.en: 'Completed', Lang.km: 'បញ្ចប់'},
  'pill.CANCELLED': {Lang.en: 'Cancelled', Lang.km: 'បោះបង់'},

  // Full sentences for notifications and the order timeline.
  'status.CONFIRMED': {
    Lang.en: 'Order confirmed',
    Lang.km: 'បានបញ្ជាក់ការបញ្ជាទិញ',
  },
  'status.PREPARING': {
    Lang.en: 'In the kitchen',
    Lang.km: 'កំពុងធ្វើនៅផ្ទះបាយ',
  },
  'status.READY': {Lang.en: 'Ready for pickup', Lang.km: 'រួចរាល់សម្រាប់មកយក'},
  'status.DELIVERING': {Lang.en: 'On the way', Lang.km: 'កំពុងដឹកជញ្ជូន'},
  'status.COMPLETED': {Lang.en: 'Completed', Lang.km: 'បានបញ្ចប់'},
  'status.CANCELLED': {Lang.en: 'Cancelled', Lang.km: 'បានបោះបង់'},
};

/// Looks up [key] in [lang], falling back to English so a key that only exists
/// in one language still renders words instead of `nav.account`.
String tr(String key, Lang lang) {
  final entry = appStrings[key];
  assert(entry != null, 'missing string key: $key');
  if (entry == null) return key;
  final value = entry[lang] ?? entry[Lang.en];
  assert(value != null, 'string "$key" has no English text');
  return value ?? key;
}

/// Substitutes `{name}`-style placeholders.
///
/// A missing variable is left as the literal `{name}` rather than replaced with
/// an empty string, so a broken call is visible in review instead of producing
/// a sentence with a hole in it.
String fill(String template, Map<String, String> vars) {
  var out = template;
  for (final entry in vars.entries) {
    out = out.replaceAll('{${entry.key}}', entry.value);
  }
  return out;
}

/// The name to show for something the API sends in both languages.
///
/// Blank or whitespace-only Khmer counts as untranslated: the CMS lets an editor
/// clear a field, and an empty dish name is worse than an English one. Same rule
/// as `frontend/src/lib/strings.ts`, so the two clients degrade identically.
String localized(String name, String? nameKm, Lang lang) {
  if (lang == Lang.km) {
    final km = nameKm?.trim();
    if (km != null && km.isNotEmpty) return km;
  }
  return name;
}

/// The app's language for a widget's context.
///
/// Read from `Localizations` rather than from `AppScope`, so a small widget that
/// only draws a translated chip does not have to depend on the whole app state.
/// `MaterialApp` is given the same `Locale`, so the two cannot disagree.
extension LangContext on BuildContext {
  Lang get appLang => Localizations.localeOf(this).languageCode == Lang.km.code
      ? Lang.km
      : Lang.en;
}

/// Holds the chosen language and persists it.
///
/// The key is the same one the website uses (`sushichef.lang`) even though the
/// two clients store their own copies — one name for one concept.
class LocaleController extends ChangeNotifier {
  Lang _lang = Lang.en;

  Lang get lang => _lang;

  static const String storageKey = 'sushichef.lang';

  /// Never throws: a failure to read the preference leaves English in place,
  /// because a language picker is not worth a crash on launch.
  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _lang = Lang.fromCode(prefs.getString(storageKey));
      notifyListeners();
    } catch (error) {
      debugPrint('locale load failed: $error');
    }
  }

  Future<void> setLang(Lang lang) async {
    if (lang == _lang) return;
    _lang = lang;
    // Listeners first so the UI switches immediately; the write is bookkeeping
    // and must not be able to hold the screen back.
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(storageKey, lang.code);
    } catch (error) {
      debugPrint('locale save failed: $error');
    }
  }
}
