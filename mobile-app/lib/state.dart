import 'package:flutter/widgets.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'i18n.dart';

String formatMoney(int cents) => '\$${(cents / 100).toStringAsFixed(2)}';

String formatSignedMoney(int cents) {
  final sign = cents < 0 ? '−' : '+';
  return '$sign${formatMoney(cents.abs())}';
}

String formatDateTime(DateTime value) =>
    DateFormat('d MMM · HH:mm').format(value);

String formatDay(DateTime value) => DateFormat('EEE d MMM').format(value);

/// Local cart line. Mirrors what the API will be asked to create.
class CartLine {
  CartLine({required this.item, this.quantity = 1, this.note});

  final MenuItemModel item;
  int quantity;
  String? note;

  int get lineTotalCents => item.priceCents * quantity;

  CartLineRequest toRequest() =>
      CartLineRequest(menuItemId: item.id, quantity: quantity, note: note);
}

/// Same math as `backend/src/money.ts` and `frontend/src/lib/cartTotals.ts`.
class CartTotals {
  const CartTotals({
    required this.subtotalCents,
    required this.deliveryFeeCents,
    required this.taxCents,
    required this.totalCents,
  });

  final int subtotalCents;
  final int deliveryFeeCents;
  final int taxCents;
  final int totalCents;

  static const empty = CartTotals(
    subtotalCents: 0,
    deliveryFeeCents: 0,
    taxCents: 0,
    totalCents: 0,
  );

  int get pointsEarned => totalCents ~/ 100;
}

const int deliveryFeeCentsConst = 200;
const double taxRateConst = 0.08;

class CartController extends ChangeNotifier {
  final Map<String, CartLine> _lines = <String, CartLine>{};

  String _mode = 'PICKUP';
  StoreModel? _store;
  List<StoreModel> _stores = const [];

  List<CartLine> get lines => _lines.values.toList(growable: false);
  List<StoreModel> get stores => _stores;
  StoreModel? get store => _store;
  String get mode => _mode;
  bool get isDelivery => _mode == 'DELIVERY';
  bool get isEmpty => _lines.isEmpty;
  int get itemCount =>
      _lines.values.fold(0, (sum, line) => sum + line.quantity);

  int quantityOf(String menuItemId) => _lines[menuItemId]?.quantity ?? 0;

  CartTotals get totals {
    final subtotal = _lines.values.fold(
      0,
      (sum, line) => sum + line.lineTotalCents,
    );
    if (subtotal == 0) return CartTotals.empty;
    final fee = isDelivery ? deliveryFeeCentsConst : 0;
    final tax = (subtotal * taxRateConst).round();
    return CartTotals(
      subtotalCents: subtotal,
      deliveryFeeCents: fee,
      taxCents: tax,
      totalCents: subtotal + fee + tax,
    );
  }

  void setMode(String mode) {
    if (_mode == mode) return;
    _mode = mode;
    notifyListeners();
  }

  void setStores(List<StoreModel> stores) {
    _stores = stores;
    if (_store == null && stores.isNotEmpty) {
      _store = stores.firstWhere(
        (s) => s.isDefault,
        orElse: () => stores.first,
      );
    }
    notifyListeners();
  }

  void setStore(StoreModel store) {
    _store = store;
    notifyListeners();
  }

  void add(MenuItemModel item, {int quantity = 1, String? note}) {
    final existing = _lines[item.id];
    if (existing == null) {
      _lines[item.id] = CartLine(item: item, quantity: quantity, note: note);
    } else {
      existing.quantity += quantity;
      if (note != null && note.trim().isNotEmpty) existing.note = note;
    }
    notifyListeners();
  }

  void increment(String menuItemId) {
    final line = _lines[menuItemId];
    if (line == null) return;
    line.quantity += 1;
    notifyListeners();
  }

  void decrement(String menuItemId) {
    final line = _lines[menuItemId];
    if (line == null) return;
    if (line.quantity <= 1) {
      _lines.remove(menuItemId);
    } else {
      line.quantity -= 1;
    }
    notifyListeners();
  }

  void remove(String menuItemId) {
    _lines.remove(menuItemId);
    notifyListeners();
  }

  void clear() {
    _lines.clear();
    notifyListeners();
  }

  List<CartLineRequest> toRequest() =>
      _lines.values.map((line) => line.toRequest()).toList(growable: false);
}

class SessionController extends ChangeNotifier {
  static const _tokenKey = 'sushiChef.token';

  /// Same key the app used in `SharedPreferences` before secure storage, so the
  /// first launch after the update picks the existing session up instead of
  /// signing everybody out.
  static const _legacyKey = _tokenKey;

  final _secure = const FlutterSecureStorage();

  AppUser? _user;
  bool _restoring = true;

  AppUser? get user => _user;
  bool get isSignedIn => _user != null;
  bool get restoring => _restoring;

  /// A phone on file, or null when the account was created with Telegram.
  bool get hasPhone => _user?.hasPhone ?? false;

  Future<String?> _readToken() async {
    try {
      final stored = await _secure.read(key: _tokenKey);
      if (stored != null && stored.isNotEmpty) return stored;
    } catch (_) {
      // Keychain/Keystore can fail on a restored backup; fall through to the
      // legacy store rather than locking the customer out.
    }
    final prefs = await SharedPreferences.getInstance();
    final legacy = prefs.getString(_legacyKey);
    if (legacy == null || legacy.isEmpty) return null;
    await _writeToken(legacy);
    await prefs.remove(_legacyKey);
    return legacy;
  }

  Future<void> _writeToken(String token) async {
    try {
      await _secure.write(key: _tokenKey, value: token);
    } catch (_) {
      // Still usable for this launch; worst case the customer signs in again.
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_legacyKey, token);
    }
  }

  Future<void> _clearToken() async {
    try {
      await _secure.delete(key: _tokenKey);
    } catch (_) {}
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_legacyKey);
  }

  Future<void> restore() async {
    final saved = await _readToken();
    if (saved != null) {
      Api.instance.token = saved;
      try {
        _user = await Api.instance.me();
      } on ApiException catch (error) {
        // Only a *rejected* token ends the session. A network failure (API
        // restarting, adb tunnel dropped) used to clear the token too, which
        // signed the customer out mid-checkout the moment the API restarted.
        // Keep the token and let refresh() pick the session back up.
        if (error.status == 401 || error.status == 403) {
          Api.instance.token = null;
          await _clearToken();
        }
      }
    }
    _restoring = false;
    notifyListeners();
  }

  Future<OtpChallenge> requestOtp(String phone) =>
      Api.instance.requestOtp(phone);

  /// Returns the server's answer so the caller can act on `needsProfile` /`
  /// `needsPhone`; the token is already stored by the time this resolves.
  Future<AuthResult> verifyOtp(String phone, String code) async {
    final result = await Api.instance.verifyOtp(phone, code);
    await adopt(result);
    return result;
  }

  /// Every sign-in path (phone, Telegram, later Google/Apple) ends here, so the
  /// token is stored in exactly one place.
  Future<void> adopt(AuthResult result) async {
    await _writeToken(result.token);
    Api.instance.token = result.token;
    _user = result.user;
    notifyListeners();
  }

  Future<void> refresh() async {
    // `isSignedIn` is false while a token exists but /me has not answered yet
    // (see restore), so gate on the token itself or a recovered session can
    // never be picked up.
    if (Api.instance.token == null) return;
    _user = await Api.instance.me();
    notifyListeners();
  }

  /// Name, email and contact number. A phone added here is contact data only —
  /// there is no SMS channel, so it authenticates nothing.
  Future<void> updateProfile({
    String? name,
    String? email,
    String? phone,
  }) async {
    _user = await Api.instance.updateMe(name: name, email: email, phone: phone);
    notifyListeners();
  }

  void applyUser(AppUser user) {
    _user = user;
    notifyListeners();
  }

  Future<void> signOut() async {
    await _clearToken();
    Api.instance.token = null;
    _user = null;
    notifyListeners();
  }

  /// Play Store "delete my account": the server masks the profile and drops the
  /// identities, then this device forgets the session.
  Future<void> deleteAccount() async {
    await Api.instance.deleteMe();
    await signOut();
  }
}

/// Rebuilds every listener when either controller changes.
class AppState extends Listenable {
  AppState({required this.session, required this.cart, required this.locale})
    : _merged = Listenable.merge([session, cart, locale]);

  final SessionController session;
  final CartController cart;

  /// The chosen language. In the merge above on purpose: every screen already
  /// rebuilds when the cart or session changes, so joining them means one
  /// listener covers a language switch too — no second plumbing path.
  final LocaleController locale;
  final Listenable _merged;

  @override
  void addListener(VoidCallback listener) => _merged.addListener(listener);

  @override
  void removeListener(VoidCallback listener) =>
      _merged.removeListener(listener);
}

/// Short-hands so a build method reads `app.t('nav.home')` rather than threading
/// the current `Lang` through every call.
extension AppStateI18n on AppState {
  Lang get lang => locale.lang;

  String t(String key) => tr(key, locale.lang);

  /// A name the API sends in both languages, resolved for the current one.
  String place(String name, String? nameKm) =>
      localized(name, nameKm, locale.lang);
}

class AppScope extends InheritedWidget {
  const AppScope({super.key, required this.state, required super.child});

  final AppState state;

  static AppState of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope is missing above this widget');
    return scope!.state;
  }

  @override
  bool updateShouldNotify(AppScope oldWidget) => state != oldWidget.state;
}
