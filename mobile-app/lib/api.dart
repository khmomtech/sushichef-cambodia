import 'dart:convert';
import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import 'i18n.dart';

/// Where the API lives. Override with:
///   flutter run --dart-define=API_BASE=http://192.168.1.21:4000
///
/// A debug build falls back to the local API. A **release** build must be given
/// the real base URL: the fallback used to compile into release builds too, so a
/// Play build would quietly point at a machine that only exists on the
/// developer's desk. In release we return an unresolvable host instead, so the
/// customer sees "cannot reach the kitchen" rather than a half-loaded menu.
const missingApiBase = 'https://api-base-not-configured.invalid';

String resolveBaseUrl() {
  const override = String.fromEnvironment('API_BASE');
  if (override.isNotEmpty) return override;
  if (kReleaseMode) return missingApiBase;
  if (kIsWeb) return 'http://localhost:4000';
  if (defaultTargetPlatform == TargetPlatform.android) {
    return 'http://10.0.2.2:4000';
  }
  return 'http://127.0.0.1:4000';
}

class ApiException implements Exception {
  ApiException(this.message, {this.code, this.status, this.detail});

  final String message;
  final String? code;
  final int? status;

  /// Full error body, so callers can read fields like `opensAt` on `store_closed`.
  final Map<String, dynamic>? detail;

  @override
  String toString() => 'ApiException($code ?? status): $message';
}

/// Key for one checkout attempt, so a retried POST returns the original order
/// instead of charging twice. Only needs to be unique, not cryptographically
/// meaningful.
String newIdempotencyKey() {
  final random = Random.secure();
  final stamp = DateTime.now().microsecondsSinceEpoch.toRadixString(36);
  final noise = List.generate(
    4,
    (_) => random.nextInt(1 << 30).toRadixString(36),
  ).join();
  return 'sc-$stamp-$noise';
}

// ───────────────────────────────────────────── models

class AppUser {
  const AppUser({
    required this.id,
    required this.phone,
    required this.balanceCents,
    required this.points,
    this.name,
    this.email,
  });

  final String id;

  /// Null for an account created with Telegram that has not given a number yet.
  final String? phone;
  final String? name;
  final String? email;
  final int balanceCents;
  final int points;

  bool get hasPhone => phone != null && phone!.isNotEmpty;

  String get displayName {
    final trimmed = name?.trim();
    if (trimmed != null && trimmed.isNotEmpty) return trimmed;
    return hasPhone ? phone! : 'there';
  }

  factory AppUser.fromJson(Map<String, dynamic> json) {
    return AppUser(
      id: json['id'] as String,
      phone: json['phone'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      balanceCents: json['balanceCents'] as int? ?? 0,
      points: json['points'] as int? ?? 0,
    );
  }
}

class StoreModel {
  const StoreModel({
    required this.id,
    required this.name,
    required this.city,
    required this.address,
    required this.isDefault,
    this.phone,
    this.hours,
    this.isOpen = true,
    this.acceptingOrders = true,
    this.opensAt,
    this.closesAt,
    this.lastOrderAt,
    this.nameKm,
    this.addressKm,
    this.lat,
    this.lng,
  });

  final String id;
  final String name;
  final String city;
  final String address;
  final bool isDefault;
  final String? phone;
  final String? hours;

  /// Inside trading hours right now.
  final bool isOpen;

  /// Accepting new orders — false outside hours and after the last-order cut-off.
  final bool acceptingOrders;
  final String? opensAt;
  final String? closesAt;
  final String? lastOrderAt;

  /// Khmer wording, when the branch has been translated.
  final String? nameKm;
  final String? addressKm;

  /// Coordinates for a map deep link. Null for a branch someone added without
  /// geocoding it, in which case directions fall back to the address text.
  final double? lat;
  final double? lng;

  /// Opens the phone's map app rather than drawing a map in the app: a map SDK
  /// is megabytes and a key, and every phone already has a better one. Google's
  /// `search/?api=1` form is understood by Google Maps on both platforms.
  String? get directionsUrl {
    if (lat != null && lng != null) {
      return 'https://www.google.com/maps/search/?api=1&query=$lat,$lng';
    }
    final query = '$name $address $city'.trim();
    if (query.isEmpty) return null;
    return 'https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent(query)}';
  }

  /// First dialable number, digits only. The real data reads
  /// "010 913 913 / 012 686 050" — a `tel:` with the slash in it does nothing.
  String? get dialUrl {
    final raw = phone;
    if (raw == null) return null;
    final first = raw.split('/').first.replaceAll(RegExp(r'[^0-9+]'), '');
    return first.isEmpty ? null : 'tel:$first';
  }

  /// 'Closed · opens 11:00' when shut, otherwise the usual hours copy.
  String get statusLine => acceptingOrders
      ? (hours ?? '')
      : isOpen
      ? 'Last order was ${lastOrderAt ?? closesAt} · opens $opensAt tomorrow'
      : 'Closed · opens $opensAt';

  factory StoreModel.fromJson(Map<String, dynamic> json) {
    return StoreModel(
      id: json['id'] as String,
      name: json['name'] as String,
      city: json['city'] as String,
      address: json['address'] as String? ?? '',
      isDefault: json['isDefault'] as bool? ?? false,
      phone: json['phone'] as String?,
      hours: json['hours'] as String?,
      isOpen: json['isOpen'] as bool? ?? true,
      acceptingOrders: json['acceptingOrders'] as bool? ?? true,
      opensAt: json['opensAt'] as String?,
      closesAt: json['closesAt'] as String?,
      lastOrderAt: json['lastOrderAt'] as String?,
      nameKm: json['nameKm'] as String?,
      addressKm: json['addressKm'] as String?,
      lat: (json['lat'] as num?)?.toDouble(),
      lng: (json['lng'] as num?)?.toDouble(),
    );
  }
}

/// One pushed change from the order feed.
class OrderEvent {
  const OrderEvent({required this.type, required this.order});

  final String type;
  final OrderModel order;
}

/// Human wording for an order status, shared by the timeline and change alerts.
///
/// A status this build does not know (the server added one) still shows its raw
/// code rather than an empty line, which is how the old switch behaved.
String statusLabel(String status, [Lang lang = Lang.en]) {
  final key = 'status.$status';
  if (!appStrings.containsKey(key)) return status;
  return tr(key, lang);
}

/// One hero banner, mirroring the website's `HeroSlide` so both clients can be
/// edited from the same CMS row instead of drifting apart.
class HeroSlideModel {
  const HeroSlideModel({
    required this.id,
    required this.eyebrow,
    required this.title,
    required this.copy,
    required this.primaryLabel,
    required this.secondaryLabel,
    this.eyebrowKm,
    this.titleKm,
    this.copyKm,
    this.primaryLabelKm,
    this.secondaryLabelKm,
  });

  final String id;
  final String eyebrow;

  /// Newlines are line breaks the editor chose on purpose — the hero sets one
  /// line per line rather than letting a wide screen decide.
  final String title;
  final String copy;
  final String primaryLabel;
  final String secondaryLabel;
  final String? eyebrowKm;
  final String? titleKm;
  final String? copyKm;
  final String? primaryLabelKm;
  final String? secondaryLabelKm;

  List<String> get titleLines => title
      .split('\n')
      .map((line) => line.trim())
      .where((line) => line.isNotEmpty)
      .toList(growable: false);

  factory HeroSlideModel.fromJson(Map<String, dynamic> json) => HeroSlideModel(
    id: json['id'] as String,
    eyebrow: json['eyebrow'] as String? ?? '',
    title: json['title'] as String? ?? '',
    copy: json['copy'] as String? ?? '',
    primaryLabel: json['primaryLabel'] as String? ?? '',
    secondaryLabel: json['secondaryLabel'] as String? ?? '',
    eyebrowKm: json['eyebrowKm'] as String?,
    titleKm: json['titleKm'] as String?,
    copyKm: json['copyKm'] as String?,
    primaryLabelKm: json['primaryLabelKm'] as String?,
    secondaryLabelKm: json['secondaryLabelKm'] as String?,
  );
}

class CategoryModel {
  const CategoryModel({
    required this.id,
    required this.name,
    required this.slug,
    this.nameKm,
  });

  final String id;
  final String name;

  /// Khmer name, or null when this category has not been translated. The API
  /// always sends both languages; the client picks, so no `?lang=` round trip.
  final String? nameKm;
  final String slug;

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    return CategoryModel(
      id: json['id'] as String,
      name: json['name'] as String,
      nameKm: json['nameKm'] as String?,
      slug: json['slug'] as String,
    );
  }
}

class MenuItemModel {
  const MenuItemModel({
    required this.id,
    required this.name,
    required this.description,
    required this.priceCents,
    required this.imageKey,
    required this.categorySlug,
    required this.categoryName,
    this.nameKm,
    this.descriptionKm,
    this.categoryNameKm,
    this.pieces,
    this.imageUrl,
  });

  final String id;
  final String name;
  final String description;

  /// Khmer name/description. Null or blank means this dish is not translated
  /// yet and the English one is shown (see `localized` in i18n.dart).
  final String? nameKm;
  final String? descriptionKm;
  final int priceCents;
  final String imageKey;
  final String categorySlug;
  final String categoryName;
  final String? categoryNameKm;
  final int? pieces;

  /// Server-relative photo path, e.g. `/menu/sn9.png`. Null when no photo of
  /// this dish was archived — the UI falls back to the brand glyph.
  final String? imageUrl;

  /// "8 pieces · Salmon, avocado", in the language asked for.
  ///
  /// The unit word lives in `i18n.dart` rather than being concatenated here, so
  /// Khmer can put its own word after the number without a second format.
  String subtitleIn(Lang lang) {
    final parts = <String>[
      if (pieces != null) '$pieces ${tr('unit.pieces', lang)}',
      localized(description, descriptionKm, lang),
    ];
    return parts.join(' · ');
  }

  /// English subtitle, for callers with no language to hand (notifications).
  String get subtitle => subtitleIn(Lang.en);

  factory MenuItemModel.fromJson(Map<String, dynamic> json) {
    final category = json['category'] as Map<String, dynamic>? ?? const {};
    return MenuItemModel(
      id: json['id'] as String,
      name: json['name'] as String,
      nameKm: json['nameKm'] as String?,
      description: json['description'] as String? ?? '',
      descriptionKm: json['descriptionKm'] as String?,
      priceCents: json['priceCents'] as int,
      pieces: json['pieces'] as int?,
      imageKey: json['imageKey'] as String? ?? 'sushi',
      imageUrl: json['imageUrl'] as String?,
      categorySlug: category['slug'] as String? ?? '',
      categoryName: category['name'] as String? ?? '',
      categoryNameKm: category['nameKm'] as String?,
    );
  }
}

class MenuResponse {
  const MenuResponse({required this.categories, required this.items});

  final List<CategoryModel> categories;
  final List<MenuItemModel> items;
}

class OrderLineModel {
  const OrderLineModel({
    required this.menuItemId,
    required this.name,
    required this.unitPriceCents,
    required this.quantity,
    this.note,
  });

  final String menuItemId;
  final String name;
  final int unitPriceCents;
  final int quantity;
  final String? note;

  int get lineTotalCents => unitPriceCents * quantity;

  factory OrderLineModel.fromJson(Map<String, dynamic> json) {
    return OrderLineModel(
      menuItemId: json['menuItemId'] as String,
      name: json['name'] as String,
      unitPriceCents: json['unitPriceCents'] as int,
      quantity: json['quantity'] as int,
      note: json['note'] as String?,
    );
  }
}

class OrderModel {
  const OrderModel({
    required this.id,
    required this.code,
    required this.mode,
    required this.status,
    required this.subtotalCents,
    required this.deliveryFeeCents,
    required this.taxCents,
    required this.totalCents,
    required this.storeName,
    required this.storeAddress,
    required this.items,
    required this.createdAt,
    required this.paidWithBalance,
    this.address,
    this.note,
  });

  final String id;
  final String code;
  final String mode; // PICKUP | DELIVERY
  final String status;
  final int subtotalCents;
  final int deliveryFeeCents;
  final int taxCents;
  final int totalCents;
  final String storeName;
  final String storeAddress;
  final List<OrderLineModel> items;
  final DateTime createdAt;
  final bool paidWithBalance;
  final String? address;
  final String? note;

  bool get isActive =>
      const ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'].contains(status);
  bool get isPickup => mode == 'PICKUP';

  /// Only before the kitchen starts — the server refuses later (see CANCELLABLE).
  bool get canCancel => status == 'CONFIRMED';

  int get itemCount => items.fold(0, (sum, i) => sum + i.quantity);

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    final store = json['store'] as Map<String, dynamic>? ?? const {};
    final items = (json['items'] as List<dynamic>? ?? const [])
        .map((e) => OrderLineModel.fromJson(e as Map<String, dynamic>))
        .toList();
    return OrderModel(
      id: json['id'] as String,
      code: json['code'] as String,
      mode: json['mode'] as String,
      status: json['status'] as String,
      subtotalCents: json['subtotalCents'] as int,
      deliveryFeeCents: json['deliveryFeeCents'] as int,
      taxCents: json['taxCents'] as int,
      totalCents: json['totalCents'] as int,
      storeName: store['name'] as String? ?? '',
      storeAddress: store['address'] as String? ?? '',
      items: items,
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
      paidWithBalance: json['paidWithBalance'] as bool? ?? false,
      address: json['address'] as String?,
      note: json['note'] as String?,
    );
  }
}

class Reward {
  const Reward({
    required this.id,
    required this.title,
    required this.description,
    required this.pointsCost,
    required this.kind,
    required this.affordable,
  });

  final String id;
  final String title;
  final String description;
  final int pointsCost;
  final String kind;
  final bool affordable;

  factory Reward.fromJson(Map<String, dynamic> json) {
    return Reward(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String? ?? '',
      pointsCost: json['pointsCost'] as int,
      kind: json['kind'] as String? ?? 'DISCOUNT',
      affordable: json['affordable'] as bool? ?? false,
    );
  }
}

class Redemption {
  const Redemption({
    required this.code,
    required this.title,
    required this.pointsCost,
    required this.createdAt,
  });

  final String code;
  final String title;
  final int pointsCost;
  final DateTime createdAt;

  factory Redemption.fromJson(Map<String, dynamic> json) {
    return Redemption(
      code: json['code'] as String,
      title: json['title'] as String,
      pointsCost: json['pointsCost'] as int,
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
    );
  }
}

class RewardsResponse {
  const RewardsResponse({
    required this.points,
    required this.rewards,
    required this.redemptions,
  });

  final int points;
  final List<Reward> rewards;
  final List<Redemption> redemptions;
}

class WalletTransaction {
  const WalletTransaction({
    required this.kind,
    required this.amountCents,
    required this.note,
    required this.createdAt,
  });

  final String kind;
  final int amountCents;
  final String note;
  final DateTime createdAt;

  factory WalletTransaction.fromJson(Map<String, dynamic> json) {
    return WalletTransaction(
      kind: json['kind'] as String,
      amountCents: json['amountCents'] as int,
      note: json['note'] as String? ?? '',
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
    );
  }
}

class WalletResponse {
  const WalletResponse({
    required this.balanceCents,
    required this.points,
    required this.transactions,
  });

  final int balanceCents;
  final int points;
  final List<WalletTransaction> transactions;
}

class CartLineRequest {
  const CartLineRequest({
    required this.menuItemId,
    required this.quantity,
    this.note,
  });

  final String menuItemId;
  final int quantity;
  final String? note;

  Map<String, dynamic> toJson() => {
    'menuItemId': menuItemId,
    'quantity': quantity,
    if (note != null && note!.trim().isNotEmpty) 'note': note!.trim(),
  };
}

class AuthResult {
  const AuthResult({
    required this.token,
    required this.user,
    this.needsProfile = false,
    this.needsPhone = false,
  });

  final String token;
  final AppUser user;

  /// The server had nothing to greet this account by.
  final bool needsProfile;

  /// No phone on file yet — asked once, skippable, asked again at checkout.
  final bool needsPhone;

  factory AuthResult.fromJson(Map<String, dynamic> json) {
    return AuthResult(
      token: json['token'] as String,
      user: AppUser.fromJson(json['user'] as Map<String, dynamic>),
      needsProfile: json['needsProfile'] as bool? ?? false,
      needsPhone: json['needsPhone'] as bool? ?? false,
    );
  }
}

/// Which sign-in methods this deployment can complete (GET /health → auth).
class AuthAvailability {
  const AuthAvailability({
    required this.phone,
    required this.telegram,
    this.devCode = false,
  });

  final bool phone;
  final bool telegram;

  /// The API echoes one-time codes in its response (development only). The app
  /// hides its demo-account hint unless this is true.
  final bool devCode;

  static const none = AuthAvailability(phone: false, telegram: false);

  bool get any => phone || telegram;

  factory AuthAvailability.fromJson(Map<String, dynamic> json) {
    return AuthAvailability(
      phone: json['phone'] as bool? ?? false,
      telegram: json['telegram'] as bool? ?? false,
      devCode: json['devCode'] as bool? ?? false,
    );
  }
}

/// `GET /health` as the app cares about it: what can be offered, not uptime.
class ServerHealth {
  const ServerHealth({required this.auth, required this.walletTopUp});

  final AuthAvailability auth;

  /// False means `POST /wallet/topup` is refused — crediting money with no
  /// payment taken is a demo-only affordance, so the button must not exist in a
  /// real deployment.
  final bool walletTopUp;

  static const none = ServerHealth(
    auth: AuthAvailability.none,
    walletTopUp: false,
  );
}

class TelegramChallenge {
  const TelegramChallenge({
    required this.nonce,
    required this.deepLink,
    required this.webLink,
  });

  final String nonce;
  final String deepLink;
  final String webLink;
}

class OtpChallenge {
  const OtpChallenge({required this.phone, this.devCode});

  final String phone;
  final String? devCode;
}

// ───────────────────────────────────────────── client

class Api {
  Api._();

  static final Api instance = Api._();

  /// Where the API lives — also the prefix for `/menu/*.png` photography.
  static final String baseUrl = resolveBaseUrl();

  final Dio _dio = Dio(
    BaseOptions(
      baseUrl: resolveBaseUrl(),
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 12),
      // No default content-type: Fastify rejects an empty body that still
      // declares application/json, which silently broke POST /cancel and
      // POST /advance (they carry no body).
      // We map every failure ourselves so the UI has one error type to catch.
      validateStatus: (_) => true,
    ),
  );

  String? token;

  Map<String, dynamic> _body(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    return const {};
  }

  Future<Map<String, dynamic>> _send(
    String method,
    String path, {
    Object? body,
    Map<String, dynamic>? query,
    Map<String, String>? headers,
  }) async {
    late final Response<dynamic> response;
    try {
      response = await _dio.request<dynamic>(
        path,
        data: body,
        queryParameters: query,
        options: Options(
          method: method,
          // Only declare JSON when we actually send a body.
          contentType: body == null ? null : Headers.jsonContentType,
          headers: {
            if (token != null) 'authorization': 'Bearer $token',
            ...?headers,
          },
        ),
      );
    } on DioException catch (error) {
      // Dio's own text ("The request took longer than 0:00:12.000000 … try
      // raising RequestOptions.receiveTimeout") was being painted straight into
      // an error screen. A customer gets a sentence; the technical detail stays
      // in `detail` for logs.
      final kind = switch (error.type) {
        DioExceptionType.connectionTimeout ||
        DioExceptionType.sendTimeout ||
        DioExceptionType.receiveTimeout => 'timeout',
        DioExceptionType.connectionError => 'offline',
        _ => 'network',
      };
      throw ApiException(
        switch (kind) {
          'timeout' =>
            'The kitchen is taking too long to answer. Please try again.',
          'offline' =>
            "Can't reach the kitchen. Check your connection and try again.",
          _ => 'Something went wrong reaching the kitchen. Please try again.',
        },
        code: kind,
        detail: {'technical': error.message, 'type': error.type.name},
      );
    }

    final data = _body(response.data);
    final status = response.statusCode ?? 0;
    if (status >= 200 && status < 300) return data;

    throw ApiException(
      data['error'] as String? ?? 'Request failed',
      code: data['error'] as String?,
      status: status,
      detail: data,
    );
  }

  // auth
  Future<OtpChallenge> requestOtp(String phone) async {
    final data = await _send(
      'POST',
      '/api/auth/request-otp',
      body: {'phone': phone},
    );
    return OtpChallenge(
      phone: data['phone'] as String,
      devCode: data['devCode'] as String?,
    );
  }

  Future<AuthResult> verifyOtp(String phone, String code) async {
    final data = await _send(
      'POST',
      '/api/auth/verify',
      body: {'phone': phone, 'code': code},
    );
    final result = AuthResult.fromJson(data);
    token = result.token;
    return result;
  }

  /// What this deployment can actually do, read once per screen. A capability
  /// that is missing hides its control instead of failing after a tap.
  Future<ServerHealth> serverHealth() async {
    try {
      final data = await _send('GET', '/health');
      final auth = data['auth'];
      final wallet = data['wallet'];
      return ServerHealth(
        auth: auth is Map<String, dynamic>
            ? AuthAvailability.fromJson(auth)
            : AuthAvailability.none,
        walletTopUp: wallet is Map<String, dynamic>
            ? (wallet['topUp'] as bool? ?? false)
            : false,
      );
    } on ApiException {
      // Unknown server: assume nothing extra is available rather than inventing
      // a button that will fail.
      return ServerHealth.none;
    }
  }

  /// Liveness check that is allowed to fail loudly.
  ///
  /// `serverHealth()` above wraps the same route but swallows every error and
  /// returns `ServerHealth.none`, because it exists to decide which buttons to
  /// draw. That makes it useless for "is the kitchen reachable right now?", so
  /// this one lets the `ApiException` out.
  Future<void> ping() async {
    await _send('GET', '/health');
  }

  /// Asks the API for a one-shot nonce and the deep link that completes it.
  Future<TelegramChallenge> telegramStart() async {
    final data = await _send('POST', '/api/auth/telegram/start');
    return TelegramChallenge(
      nonce: data['nonce'] as String,
      deepLink: data['deepLink'] as String,
      webLink: data['webLink'] as String,
    );
  }

  /// Null while the customer has not pressed Start yet in Telegram.
  Future<AuthResult?> telegramPoll(String nonce) async {
    final data = await _send(
      'GET',
      '/api/auth/telegram/poll',
      query: {'nonce': nonce},
    );
    if (data['status'] != 'linked') return null;
    final result = AuthResult.fromJson(data);
    token = result.token;
    return result;
  }

  Future<AppUser> me() async {
    final data = await _send('GET', '/api/me');
    return AppUser.fromJson(data['user'] as Map<String, dynamic>);
  }

  /// `phone` is stored as contact data, not as proof of identity — there is no
  /// SMS channel yet, so nothing may use it to recover an account.
  Future<AppUser> updateMe({String? name, String? email, String? phone}) async {
    final data = await _send(
      'PATCH',
      '/api/me',
      body: {'name': ?name, 'email': ?email, 'phone': ?phone},
    );
    return AppUser.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<void> deleteMe() async {
    await _send('DELETE', '/api/me');
  }

  // seasonal art
  /// Live decoration rows for one page. Unauthenticated and optional: callers
  /// treat a failure as "no art" rather than an error.
  Future<List<Map<String, dynamic>>> pageArt(String page) async {
    final data = await _send('GET', '/api/page-art', query: {'page': page});
    return ((data['art'] as List<dynamic>?) ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList(growable: false);
  }

  // catalogue
  Future<List<StoreModel>> stores() async {
    final data = await _send('GET', '/api/stores');
    return (data['stores'] as List<dynamic>)
        .map((e) => StoreModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// The same rows the website's hero slider reads, so editing a banner in the
  /// CMS changes both clients instead of only the web.
  Future<List<HeroSlideModel>> heroSlides() async {
    final data = await _send('GET', '/api/hero-slides');
    final raw = data['slides'];
    if (raw is! List) return const <HeroSlideModel>[];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(HeroSlideModel.fromJson)
        .toList(growable: false);
  }

  Future<MenuResponse> menu({String? category, String? q}) async {
    final data = await _send(
      'GET',
      '/api/menu',
      query: {
        if (category != null && category.isNotEmpty) 'category': category,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
    );
    return MenuResponse(
      categories: (data['categories'] as List<dynamic>)
          .map((e) => CategoryModel.fromJson(e as Map<String, dynamic>))
          .toList(),
      items: (data['items'] as List<dynamic>)
          .map((e) => MenuItemModel.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  // orders
  Future<List<OrderModel>> orders() async {
    final data = await _send('GET', '/api/orders');
    return (data['orders'] as List<dynamic>)
        .map((e) => OrderModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<OrderModel> orderById(String id) async {
    final data = await _send('GET', '/api/orders/$id');
    return OrderModel.fromJson(data['order'] as Map<String, dynamic>);
  }

  /// Live order events over Server-Sent Events: one item per change, pushed by
  /// the server. The call keeps streaming until cancelled.
  Stream<OrderEvent> orderEvents() async* {
    final response = await _dio.get<ResponseBody>(
      '/api/orders/stream',
      options: Options(
        responseType: ResponseType.stream,
        // The server sends a `: ping` comment every 15s. The default 12s
        // receiveTimeout therefore fired *before* the first heartbeat, so the
        // stream was aborted and re-opened every ~15 seconds (visible as a new
        // /orders/stream request in the API log). Any status change that landed
        // inside that gap was lost. Allow two heartbeat intervals.
        receiveTimeout: const Duration(seconds: 30),
        headers: {
          if (token != null) 'authorization': 'Bearer $token',
          'accept': 'text/event-stream',
        },
      ),
    );
    final body = response.data;
    if (body == null) return;
    if ((response.statusCode ?? 0) != 200) {
      throw ApiException(
        'Live updates unavailable',
        code: 'stream_failed',
        status: response.statusCode,
      );
    }
    // utf8.decoder and LineSplitter both handle boundaries the raw chunk reader
    // gets wrong: a multi-byte Khmer character or a JSON line split in two.
    await for (final line
        in utf8.decoder.bind(body.stream).transform(const LineSplitter())) {
      if (!line.startsWith('data: ')) continue;
      final map = jsonDecode(line.substring(6)) as Map<String, dynamic>;
      yield OrderEvent(
        type: map['type'] as String? ?? 'order.updated',
        order: OrderModel.fromJson(map['order'] as Map<String, dynamic>),
      );
    }
  }

  Future<OrderModel> createOrder({
    required String mode,
    required String storeId,
    required String contactName,
    required String contactPhone,
    required List<CartLineRequest> items,
    String? address,
    String? note,
    bool payWithBalance = false,
    String? idempotencyKey,
  }) async {
    final data = await _send(
      'POST',
      '/api/orders',
      headers: {'idempotency-key': ?idempotencyKey},
      body: {
        'mode': mode,
        'storeId': storeId,
        'contactName': contactName,
        'contactPhone': contactPhone,
        'items': items.map((i) => i.toJson()).toList(),
        'address': ?address,
        'note': ?note,
        'payWithBalance': payWithBalance,
      },
    );
    return OrderModel.fromJson(data['order'] as Map<String, dynamic>);
  }

  /// Register this install's FCM token so the server can push to a closed app.
  Future<void> registerDevice(
    String token, {
    String platform = 'android',
  }) async {
    await _send(
      'POST',
      '/api/devices',
      body: {'token': token, 'platform': platform},
    );
  }

  /// Stop pushes for this device (called on sign-out).
  Future<void> unregisterDevice(String token) async {
    await _send('DELETE', '/api/devices', body: {'token': token});
  }

  Future<OrderModel> cancelOrder(String id) async {
    final data = await _send('POST', '/api/orders/$id/cancel');
    return OrderModel.fromJson(data['order'] as Map<String, dynamic>);
  }

  // loyalty + wallet
  Future<RewardsResponse> rewards() async {
    final data = await _send('GET', '/api/rewards');
    return RewardsResponse(
      points: data['points'] as int,
      rewards: (data['rewards'] as List<dynamic>)
          .map((e) => Reward.fromJson(e as Map<String, dynamic>))
          .toList(),
      redemptions: (data['redemptions'] as List<dynamic>? ?? const [])
          .map((e) => Redemption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<({AppUser user, Redemption redemption})> redeem(
    String rewardId,
  ) async {
    final data = await _send('POST', '/api/rewards/$rewardId/redeem');
    return (
      user: AppUser.fromJson(data['user'] as Map<String, dynamic>),
      redemption: Redemption.fromJson(
        data['redemption'] as Map<String, dynamic>,
      ),
    );
  }

  Future<WalletResponse> wallet() async {
    final data = await _send('GET', '/api/wallet');
    return WalletResponse(
      balanceCents: data['balanceCents'] as int,
      points: data['points'] as int,
      transactions: (data['transactions'] as List<dynamic>)
          .map((e) => WalletTransaction.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<({int balanceCents, int points})> topUp(int amountCents) async {
    final data = await _send(
      'POST',
      '/api/wallet/topup',
      body: {'amountCents': amountCents},
    );
    return (
      balanceCents: data['balanceCents'] as int,
      points: data['points'] as int,
    );
  }
}
