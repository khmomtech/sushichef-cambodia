import 'package:flutter/foundation.dart';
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

  // Units.
  'unit.pieces': {Lang.en: 'pieces', Lang.km: 'ដុំ'},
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
