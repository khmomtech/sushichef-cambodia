import 'dart:async';

import 'package:flutter/material.dart';

import '../account_code.dart';
import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'home_hero.dart';
import 'item_detail.dart';
import 'order_detail.dart';

/// Brown-style home: store strip, one hero decision, then the usual.
class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.onOpenMenu,
    required this.onOpenOrders,
    required this.onOpenRewards,
    required this.onOpenAccount,
    this.ordersRefreshToken = 0,
  });

  final ValueChanged<String> onOpenMenu;
  final VoidCallback onOpenOrders;
  final VoidCallback onOpenRewards;
  final VoidCallback onOpenAccount;
  final int ordersRefreshToken;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<MenuResponse>? _menu;
  Future<List<OrderModel>>? _orders;
  bool _booted = false;

  /// Watched, not read once. `didChangeDependencies` fires *before*
  /// `SessionController.restore()` finishes, so reading `isSignedIn` there gave
  /// a cold start a completed-but-empty orders future — and nothing ever
  /// refetched it, so a signed-in customer never saw the active-order banner
  /// (found on the device 2026-12-06; the order feed in `shell.dart` had the
  /// same trap).
  SessionController? _session;

  /// True when the store list could not be fetched. Without this the strip fell
  /// back to the literal string "Phnom Penh" and still offered "Change", so a
  /// customer whose branch never loaded saw a plausible city and no hint that
  /// anything was wrong.
  bool _storesFailed = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final session = AppScope.of(context).session;
    if (!identical(session, _session)) {
      _session?.removeListener(_onSessionChanged);
      _session = session..addListener(_onSessionChanged);
    }
    if (_booted) return;
    _booted = true;
    _reload();
  }

  void _onSessionChanged() {
    if (!mounted) return;
    _reload();
  }

  @override
  void dispose() {
    _session?.removeListener(_onSessionChanged);
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant HomeScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.ordersRefreshToken != widget.ordersRefreshToken) _reload();
  }

  void _reload() {
    final app = AppScope.of(context);
    setState(() {
      _menu = Api.instance.menu();
      _orders = app.session.isSignedIn
          ? Api.instance.orders()
          : Future<List<OrderModel>>.value(const <OrderModel>[]);
    });
    if (app.cart.stores.isEmpty) {
      unawaited(_loadStores(app.cart));
    }
  }

  Future<void> _loadStores(CartController cart) async {
    try {
      final stores = await Api.instance.stores();
      cart.setStores(stores);
      if (mounted && _storesFailed) setState(() => _storesFailed = false);
    } on ApiException {
      // The list stays empty; _pickStore retries on demand. Flag it so the strip
      // can say "Branch unavailable" rather than inventing a city-level answer.
      if (mounted && !_storesFailed) setState(() => _storesFailed = true);
    }
  }

  /// Pull-to-refresh and both retry cards land here. Reloading the menu is not
  /// enough after an offline start: `restore()` deliberately keeps the token
  /// when `/me` fails, so `isSignedIn` is false and the app reads as a guest —
  /// and nothing called `refresh()` again until the app was resumed, which a
  /// user staring at "WELCOME" will not know to do.
  Future<void> _retryEverything() async {
    final session = AppScope.of(context).session;
    _reload();
    if (Api.instance.token != null && !session.isSignedIn) {
      try {
        await session.refresh();
      } on ApiException {
        // Still unreachable; the next pull tries again.
      }
    }
    await Future.wait([?_menu, ?_orders]).catchError((_) => <Object>[]);
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final session = app.session;
    final cart = app.cart;

    final user = session.user;
    // Warm paper behind the whole tab, so the header, the hero and the list all
    // sit on the same page colour BROWN uses instead of white with a band.
    return ColoredBox(
      color: AppColors.homeCream,
      child: RefreshIndicator(
        onRefresh: _retryEverything,
        color: AppColors.plum700,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 28),
          children: [
            // BROWN's Home header: the membership line on the left, the account
            // code and the alerts feed as two white circles on the right, then
            // the greeting as the largest type on the screen. The emblem stays
            // in the row because this is the first screen the app shows —
            // BROWN's own header carries no logo, ours does.
            _HomeHeader(
              signedIn: session.isSignedIn,
              onShowCode: user == null
                  ? null
                  : () => showAccountCodeSheet(context, user),
            ),
            const SizedBox(height: 18),
            // Only for signed-in customers: the banner below already carries the
            // shop's own headline, so a signed-out Home said it twice.
            if (session.isSignedIn) ...[
              Text(
                AppText.upper(
                  fill(tr('home.greeting', context.appLang), {
                    'name': (user!.name ?? 'there').split(' ').first,
                  }),
                ),
                // displayXl, not displayHero: at Khmer glyph sizes the hero
                // weight cut off its own descenders and crowded the line
                // beneath it.
                style: AppText.displayXl.copyWith(
                  height: 1.15,
                  color: AppColors.inkWarm,
                ),
              ),
              const SizedBox(height: 18),
            ],
            _StoreStrip(
              storeName: cart.store == null
                  ? 'Phnom Penh'
                  : '${cart.store!.city} · ${cart.store!.name}'
                        '${cart.store!.acceptingOrders ? '' : ' · closed'}',
              failed: _storesFailed && cart.store == null,
              closed: cart.store != null && !cart.store!.acceptingOrders,
              onTap: () => _pickStore(context, cart),
            ),
            const SizedBox(height: 18),
            HomeHero(
              onOrder: () => widget.onOpenMenu(cart.mode),
              onExplore: () => widget.onOpenMenu(cart.mode),
            ),
            const SizedBox(height: 18),
            Row(
              children: [
                Expanded(
                  child: _ModeButton(
                    icon: 'pickup',
                    label: tr('cart.pickup', context.appLang),
                    selected: !cart.isDelivery,
                    primary: true,
                    onTap: () {
                      cart.setMode('PICKUP');
                      widget.onOpenMenu('PICKUP');
                    },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _ModeButton(
                    icon: 'delivery',
                    label: tr('cart.delivery', context.appLang),
                    selected: cart.isDelivery,
                    onTap: () {
                      cart.setMode('DELIVERY');
                      widget.onOpenMenu('DELIVERY');
                    },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Center(
              child: TextAction(
                cart.isDelivery
                    ? tr('home.switchToPickup', context.appLang)
                    : tr('home.chooseDelivery', context.appLang),
                onTap: () {
                  final next = cart.isDelivery ? 'PICKUP' : 'DELIVERY';
                  cart.setMode(next);
                  widget.onOpenMenu(next);
                },
              ),
            ),
            const SizedBox(height: 8),
            _ActiveOrderBanner(
              future: _orders,
              onOpenOrders: widget.onOpenOrders,
            ),
            if (session.isSignedIn) ...[
              const SizedBox(height: 16),
              _MembershipCard(
                user: session.user!,
                onOpenRewards: widget.onOpenRewards,
                onOpenAccount: widget.onOpenAccount,
              ),
            ],
            const SizedBox(height: 18),
            SectionHeader(
              title: tr('home.chefPicks', context.appLang),
              actionLabel: tr('home.viewMenu', context.appLang),
              onAction: () => widget.onOpenMenu(cart.mode),
            ),
            const SizedBox(height: 10),
            FutureBuilder<MenuResponse>(
              future: _menu,
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 32),
                    child: Center(
                      child: CircularProgressIndicator(
                        color: AppColors.plum700,
                      ),
                    ),
                  );
                }
                if (snapshot.hasError) {
                  return _RetryCard(
                    message: tr('home.menuUnavailable', context.appLang),
                    onRetry: () => unawaited(_retryEverything()),
                  );
                }
                final items = (snapshot.data?.items ?? const <MenuItemModel>[])
                    .take(3)
                    .toList();
                return Column(
                  children: [
                    for (final item in items)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: _PickRow(item: item),
                      ),
                  ],
                );
              },
            ),
            const Hairline(),
            InkWell(
              onTap: widget.onOpenOrders,
              borderRadius: BorderRadius.circular(AppRadii.md),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(
                  children: [
                    BrandIcon('history', size: 22),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        tr('home.orderAgain', context.appLang),
                        style: AppText.ui(14.5, 600, color: AppColors.plum700),
                      ),
                    ),
                    const Text(
                      '›',
                      style: TextStyle(color: AppColors.plum700, fontSize: 18),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pickStore(BuildContext context, CartController cart) async {
    var stores = cart.stores;
    if (stores.isEmpty) {
      // The start-up fetch can lose a race with the phone's Wi-Fi coming up, so
      // retry here instead of telling the customer there are no stores.
      try {
        stores = await Api.instance.stores();
        cart.setStores(stores);
      } on ApiException {
        if (context.mounted) {
          showAppSnack(context, tr('home.storesFailed', context.appLang));
        }
        return;
      }
    }
    if (!context.mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 8),
              child: Text(
                tr('home.chooseStore', context.appLang),
                style: AppText.displayMd,
              ),
            ),
            for (final store in stores)
              ListTile(
                onTap: () {
                  cart.setStore(store);
                  Navigator.of(sheetContext).pop();
                },
                leading: const BrandIcon('location', size: 22),
                title: Text(
                  '${store.city} · ${store.name}',
                  style: AppText.titleSm,
                ),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(store.address, style: AppText.caption),
                    Text(
                      store.statusLine,
                      style: AppText.caption.copyWith(
                        color: store.acceptingOrders
                            ? AppColors.inkMuted
                            : AppColors.danger,
                      ),
                    ),
                    if (store.phone != null)
                      Text(store.phone!, style: AppText.caption),
                  ],
                ),
                isThreeLine: true,
                trailing: cart.store?.id == store.id
                    ? const Icon(
                        Icons.check,
                        color: AppColors.plum700,
                        size: 20,
                      )
                    : null,
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }
}

/// BROWN's header: a quiet tier line over the member label, the emblem on the
/// left, and the two white circles (account code, alerts) on the right.
///
/// The greeting that follows is page content and stays in the list, so a
/// signed-in Home opens with "Hello, Sokha." at the largest size on screen.
class _HomeHeader extends StatelessWidget {
  const _HomeHeader({required this.signedIn, this.onShowCode});

  final bool signedIn;

  /// Null when there is no account yet — a guest has no code to show, so the
  /// QR circle is omitted rather than opening a dead sheet.
  final VoidCallback? onShowCode;

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    return Row(
      children: [
        const BrandEmblem(size: 34),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (signedIn)
                Text(
                  tr('home.tier', lang),
                  style: AppText.ui(
                    10,
                    700,
                    // Khmer vowel marks sit above the glyph; the tight default
                    // line-height decapitates them.
                    height: 1.7,
                    letterSpacing: 1.6,
                    color: AppColors.inkTaupe,
                  ),
                ),
              Text(
                signedIn
                    ? tr('home.memberTitle', lang)
                    : tr('home.welcome', lang),
                style: AppText.ui(
                  18,
                  650,
                  height: 1.25,
                  color: AppColors.inkWarm,
                ),
              ),
            ],
          ),
        ),
        if (onShowCode != null) ...[
          HeaderAction(
            label: tr('account.payCode', lang),
            onTap: onShowCode,
            child: const BrandIcon('qr-scan', size: 20),
          ),
          const SizedBox(width: 10),
        ],
        const NotificationBell(circle: true),
      ],
    );
  }
}

class _StoreStrip extends StatelessWidget {
  const _StoreStrip({
    required this.storeName,
    required this.onTap,
    this.closed = false,
    this.failed = false,
  });

  final String storeName;
  final VoidCallback onTap;
  final bool closed;

  /// The list of branches could not be loaded — say so instead of showing a city.
  final bool failed;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            const BrandIcon('location', size: 20),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                failed
                    ? tr('home.branchUnavailable', context.appLang)
                    : storeName,
                style: failed
                    ? AppText.titleSm.copyWith(color: AppColors.danger)
                    : closed
                    ? AppText.titleSm.copyWith(color: AppColors.danger)
                    : AppText.titleSm,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            Text(
              failed
                  ? tr('offline.retry', context.appLang)
                  : tr('home.change', context.appLang),
              style: AppText.ui(13, 600, color: AppColors.plum700),
            ),
            const SizedBox(width: 2),
            const BrandIcon('customize', size: 15),
          ],
        ),
      ),
    );
  }
}

class _ModeButton extends StatelessWidget {
  const _ModeButton({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
    this.primary = false,
  });

  final String icon;
  final String label;
  final bool selected;

  /// Filled even when not selected. The BROWN spec makes pickup the primary
  /// action and delivery the exception, so the two must not carry equal weight
  /// on a first open.
  final bool primary;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final filled = selected || primary;
    return Material(
      color: filled ? AppColors.plum700 : AppColors.plum50,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.md),
        onTap: onTap,
        child: Container(
          height: 58,
          alignment: Alignment.center,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              // Passing `null` here does not fall back to the plum default in
              // `BrandIcon` — it drops the colour filter and shows the atlas's
              // original maroon, which looked like a second brand colour.
              BrandIcon(
                icon,
                size: 24,
                color: filled ? Colors.white : AppColors.plum700,
              ),
              const SizedBox(width: 10),
              Text(
                label,
                style: AppText.ui(
                  15,
                  600,
                  color: filled ? Colors.white : AppColors.ink,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ActiveOrderBanner extends StatelessWidget {
  const _ActiveOrderBanner({required this.future, required this.onOpenOrders});

  final Future<List<OrderModel>>? future;
  final VoidCallback onOpenOrders;

  @override
  Widget build(BuildContext context) {
    if (future == null) return const SizedBox.shrink();
    return FutureBuilder<List<OrderModel>>(
      future: future,
      builder: (context, snapshot) {
        final orders = snapshot.data ?? const <OrderModel>[];
        final active = orders.where((o) => o.isActive).toList();
        if (active.isEmpty) return const SizedBox.shrink();
        final order = active.first;

        return Padding(
          padding: const EdgeInsets.only(top: 14),
          child: Material(
            color: AppColors.plum50,
            borderRadius: BorderRadius.circular(AppRadii.md),
            child: InkWell(
              borderRadius: BorderRadius.circular(AppRadii.md),
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => OrderDetailScreen(orderId: order.id),
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 14,
                ),
                child: Row(
                  children: [
                    const BrandIcon('preparing', size: 30),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            fill(tr('home.orderStatus', context.appLang), {
                              'status': StatusPill.label(
                                order.status,
                                context.appLang,
                              ).toLowerCase(),
                            }),
                            style: AppText.titleSm,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            fill(tr('home.orderMeta', context.appLang), {
                              'code': order.code,
                              'mode': order.isPickup
                                  ? tr('cart.pickup', context.appLang)
                                  : tr('cart.delivery', context.appLang),
                              'store': order.storeName,
                            }),
                            style: AppText.caption,
                          ),
                        ],
                      ),
                    ),
                    const Text(
                      '›',
                      style: TextStyle(color: AppColors.plum700, fontSize: 18),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// Brown's loyalty card, re-keyed to Sushi Club: a tier target, a progress
/// bar, and the two destinations members actually tap (balance, rewards).
class _MembershipCard extends StatelessWidget {
  const _MembershipCard({
    required this.user,
    required this.onOpenRewards,
    required this.onOpenAccount,
  });

  final AppUser user;
  final VoidCallback onOpenRewards;
  final VoidCallback onOpenAccount;

  static const int _tierTarget = 100;

  @override
  Widget build(BuildContext context) {
    final progress = (user.points / _tierTarget).clamp(0.0, 1.0);

    return Container(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.lg),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const BrandIcon('points', size: 22),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  '${user.points} / $_tierTarget POINTS',
                  style: AppText.ui(14, 600, letterSpacing: 0.4),
                ),
              ),
              TextAction(
                tr('home.details', context.appLang),
                onTap: onOpenRewards,
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 7,
              backgroundColor: AppColors.plum50,
              valueColor: const AlwaysStoppedAnimation<Color>(
                AppColors.plum700,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            user.points >= _tierTarget
                ? tr('home.goldUnlocked', context.appLang)
                : fill(tr('home.goldProgress', context.appLang), {
                    'count': '${_tierTarget - user.points}',
                  }),
            style: AppText.caption,
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1, color: AppColors.line),
          ),
          Row(
            children: [
              Expanded(
                child: _MiniTile(
                  icon: 'wallet',
                  label: tr('home.balance', context.appLang),
                  value: formatMoney(user.balanceCents),
                  onTap: onOpenAccount,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MiniTile(
                  icon: 'rewards',
                  label: tr('nav.rewards', context.appLang),
                  value: '${user.points} pts',
                  highlight: true,
                  onTap: onOpenRewards,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _MiniTile extends StatelessWidget {
  const _MiniTile({
    required this.icon,
    required this.label,
    required this.value,
    required this.onTap,
    this.highlight = false,
  });

  final String icon;
  final String label;
  final String value;
  final VoidCallback onTap;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: highlight
          ? AppColors.gold.withValues(alpha: 0.18)
          : AppColors.plum50,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.md),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          child: Row(
            children: [
              BrandIcon(icon, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: AppText.ui(11, 500, color: AppColors.inkMuted),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      value,
                      style: AppText.ui(13, 600),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const Text(
                '›',
                style: TextStyle(fontSize: 16, color: AppColors.inkMuted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PickRow extends StatelessWidget {
  const _PickRow({required this.item});

  final MenuItemModel item;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return InkWell(
      onTap: () => showItemSheet(context, item),
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          children: [
            DishThumb(imageKey: item.imageKey, imageUrl: item.imageUrl),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.name, style: AppText.title),
                  const SizedBox(height: 3),
                  Text(
                    item.subtitle,
                    style: AppText.caption,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  Text(formatMoney(item.priceCents), style: AppText.price),
                ],
              ),
            ),
            Material(
              color: AppColors.plum700,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () {
                  app.cart.add(item);
                  showAppSnack(context, '${item.name} added to cart');
                },
                child: const SizedBox(
                  width: 38,
                  height: 38,
                  child: Center(
                    child: BrandIcon('add', size: 16, color: Colors.white),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RetryCard extends StatelessWidget {
  const _RetryCard({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        children: [
          Text(message, style: AppText.body, textAlign: TextAlign.center),
          const SizedBox(height: 14),
          OutlineButton(
            label: tr('orders.retry', context.appLang),
            onPressed: onRetry,
            expand: false,
          ),
        ],
      ),
    );
  }
}
