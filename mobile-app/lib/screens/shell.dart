import 'dart:async';

import 'package:flutter/material.dart';

import '../alerts.dart';
import '../api.dart';
import '../connection.dart';
import '../i18n.dart';
import '../notifications.dart';
import '../push.dart';
import '../realtime.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'account.dart';
import 'cart.dart';
import 'home.dart';
import 'menu.dart';
import 'orders.dart';
import 'rewards.dart';

/// Five-tab shell: Home · Menu · Orders · Rewards · Account.
/// Mirrors the Brown app's bottom bar, with the floating cart bar above it.
class RootShell extends StatefulWidget {
  const RootShell({super.key});

  @override
  State<RootShell> createState() => _RootShellState();
}

class _RootShellState extends State<RootShell> with WidgetsBindingObserver {
  int _index = 0;
  int _ordersRefreshToken = 0;

  /// Kept here because [_onOrderEvent] runs from a listener, where asking the
  /// context for a locale is not allowed. `didChangeDependencies` is the hook
  /// that fires when the locale changes.
  Lang _lang = Lang.en;

  /// Last seen status per order, so a change is announced exactly once.
  final Map<String, String> _lastStatus = {};

  /// Last reconnect count the orders screen was refreshed for.
  int _lastReconnects = 0;

  SessionController? _session;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    OrderFeed.instance.addListener(_onOrderEvent);
    // Connects as soon as a token exists; the feed itself waits for one.
    OrderFeed.instance.start();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_recoverSession());
      // Coming back from the background is the cheapest moment to ask whether
      // the kitchen is still reachable (see connection.dart).
      unawaited(ConnectionMonitor.instance.probe());
    }
  }

  /// A token that survived a failed `/me` (the API was down at launch) is only
  /// useful if something asks again. Without this the customer stayed signed
  /// out until they repeated the OTP by hand.
  Future<void> _recoverSession() async {
    final session = _session;
    if (session == null || session.isSignedIn) return;
    if (Api.instance.token == null) return;
    try {
      await session.refresh();
    } on ApiException {
      // Still unreachable — the next resume tries again.
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _lang = context.appLang;
    // didChangeDependencies fires once, before the saved token has loaded, so
    // the session is watched directly — checking it here missed the sign-in.
    final session = AppScope.of(context).session;
    if (identical(session, _session)) return;
    _session?.removeListener(_onSessionChanged);
    _session = session..addListener(_onSessionChanged);
    // The token may already be loaded and rejected only because the API was
    // unreachable; try once the shell is on screen.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_recoverSession());
    });
  }

  void _onSessionChanged() {
    if (_session?.isSignedIn ?? false) {
      OrderFeed.instance.start();
      // The server only stores a token for a known user, so register now and
      // again after any sign-in change.
      Push.registerCurrentToken();
    } else {
      OrderFeed.instance.stop();
      _lastStatus.clear();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _session?.removeListener(_onSessionChanged);
    OrderFeed.instance.removeListener(_onOrderEvent);
    super.dispose();
  }

  /// Server push — no polling. Both the snack and the OS notification fire here.
  void _onOrderEvent() {
    if (!mounted) return;
    // A reconnect is a hole in the feed: whatever the kitchen did while the
    // socket was down never arrived, and this class cannot fetch a list to
    // repair that. Re-read the orders screen instead of leaving a stale status
    // on it ("confirmed" for an order collected two minutes ago).
    final reconnects = OrderFeed.instance.reconnects;
    if (reconnects != _lastReconnects) {
      _lastReconnects = reconnects;
      _refreshOrders();
    }

    final order = OrderFeed.instance.lastOrder;
    if (order == null) return;

    final previous = _lastStatus[order.id];
    _lastStatus[order.id] = order.status;
    if (previous == null) {
      // First event seen for this order. Still do not announce it — a customer
      // who just placed it has just read the confirmation — but DO re-read.
      // Returning here without the refresh left the list showing the status it
      // was fetched with: an order already at READY when the app first heard
      // about it stayed "preparing" until the customer pulled to refresh.
      _refreshOrders();
      return;
    }
    if (previous == order.status) return;

    // One change, two audiences: the OS notification for "the app was not in
    // front of you", and the in-app feed behind the header bell for "what did
    // I miss?". They read from the same localised wording.
    AlertFeed.instance.add(order.code, order.status, orderId: order.id);

    final label = statusLabel(order.status, _lang);
    showAppSnack(context, '${order.code} · $label');
    AppNotifications.show(
      title: order.code,
      body: label,
      id: order.id.hashCode,
    );
    _refreshOrders();
  }

  void _goTo(int index) {
    // Navigation is the one moment a customer is paying attention to what is on
    // screen, so it is also the moment a stale screen is worth admitting to.
    unawaited(ConnectionMonitor.instance.probe());
    setState(() => _index = index);
  }

  void _refreshOrders() {
    setState(() => _ordersRefreshToken += 1);
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);

    return ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final userId = app.session.user?.id ?? 'guest';
        final cartCount = app.cart.itemCount;
        final totals = app.cart.totals;

        final screens = <Widget>[
          HomeScreen(
            onOpenMenu: (mode) {
              app.cart.setMode(mode);
              _goTo(1);
            },
            onOpenOrders: () => _goTo(2),
            onOpenRewards: () => _goTo(3),
            onOpenAccount: () => _goTo(4),
            ordersRefreshToken: _ordersRefreshToken,
          ),
          MenuScreen(onOpenCart: _openCart),
          OrdersScreen(
            key: ValueKey('orders-$userId-$_ordersRefreshToken'),
            onReorder: _reorder,
          ),
          RewardsScreen(key: ValueKey('rewards-$userId')),
          AccountScreen(
            key: ValueKey('account-$userId'),
            onOrdersChanged: _refreshOrders,
          ),
        ];

        return Scaffold(
          backgroundColor: AppColors.paper,
          body: SafeArea(
            bottom: false,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  children: [
                    // Not const: an identical widget would be reused as-is on a
                    // language switch, and Flutter skips rebuilding it — which
                    // left this strip speaking English under a Khmer app.
                    _OfflineBar(),
                    Expanded(
                      child: IndexedStack(index: _index, children: screens),
                    ),
                  ],
                ),
              ),
            ),
          ),
          bottomNavigationBar: SafeArea(
            top: false,
            child: Center(
              // heightFactor: 1 keeps this bar at its intrinsic height — a bare
              // Center would expand and swallow the whole body.
              heightFactor: 1,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (cartCount > 0)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                        child: _CartBar(
                          itemCount: cartCount,
                          totalCents: totals.totalCents,
                          onTap: _openCart,
                        ),
                      ),
                    _BottomBar(index: _index, onSelect: _goTo),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Future<void> _openCart() async {
    final app = AppScope.of(context);
    if (app.cart.isEmpty) {
      showAppSnack(context, 'Your cart is empty.');
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CartScreen(onOrderPlaced: _refreshOrders),
      ),
    );
  }

  Future<void> _reorder(List<OrderLineModel> lines) async {
    final app = AppScope.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final menu = await Api.instance.menu();
      final byId = {for (final item in menu.items) item.id: item};
      var added = 0;
      for (final line in lines) {
        final item = byId[line.menuItemId];
        if (item == null) continue;
        app.cart.add(item, quantity: line.quantity, note: line.note);
        added += line.quantity;
      }
      if (added == 0) {
        messenger.showSnackBar(
          const SnackBar(
            content: Text('Those dishes are no longer available.'),
          ),
        );
        return;
      }
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            '$added item${added == 1 ? '' : 's'} added to your cart.',
          ),
        ),
      );
      _goTo(1);
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    }
  }
}

/// Slim strip shown while the last probe failed.
///
/// It only states what is known — the API did not answer — and offers a re-probe
/// so it disappears the moment the kitchen is back. It deliberately does not
/// claim the data on screen is wrong: it is the last thing the server said.
class _OfflineBar extends StatelessWidget {
  const _OfflineBar();

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<bool>(
      valueListenable: ConnectionMonitor.instance,
      builder: (context, offline, _) {
        if (!offline) return const SizedBox.shrink();
        final app = AppScope.of(context);
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: Container(
            padding: const EdgeInsets.fromLTRB(12, 6, 6, 6),
            decoration: BoxDecoration(
              color: AppColors.plum50,
              borderRadius: BorderRadius.circular(AppRadii.sm),
            ),
            child: Row(
              children: [
                const Icon(Icons.cloud_off, size: 18, color: AppColors.danger),
                const SizedBox(width: 10),
                Expanded(child: Text(app.t('offline.message'))),
                TextButton(
                  onPressed: () =>
                      unawaited(ConnectionMonitor.instance.probe()),
                  child: Text(app.t('offline.retry')),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _CartBar extends StatelessWidget {
  const _CartBar({
    required this.itemCount,
    required this.totalCents,
    required this.onTap,
  });

  final int itemCount;
  final int totalCents;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.plum700,
      borderRadius: BorderRadius.circular(AppRadii.lg),
      elevation: 6,
      shadowColor: AppColors.plum900.withValues(alpha: 0.35),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.lg),
        onTap: onTap,
        child: SizedBox(
          height: 56,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18),
            child: Row(
              children: [
                BrandIcon('cart', size: 22, color: Colors.white),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    fill(
                      tr(
                        itemCount == 1 ? 'cart.viewOne' : 'cart.viewMany',
                        context.appLang,
                      ),
                      {'count': '$itemCount'},
                    ),
                    style: AppText.ui(14.5, 600, color: Colors.white),
                  ),
                ),
                Text(
                  formatMoney(totalCents),
                  style: AppText.ui(15.5, 700, color: Colors.white),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _BottomBar extends StatelessWidget {
  const _BottomBar({required this.index, required this.onSelect});

  final int index;
  final ValueChanged<int> onSelect;

  /// Keys, not text: the label is resolved in [build] so a language switch does
  /// not need a new list.
  static const _tabs = <({String icon, String key})>[
    (icon: 'home', key: 'nav.home'),
    (icon: 'menu', key: 'nav.menu'),
    (icon: 'orders', key: 'nav.orders'),
    (icon: 'rewards', key: 'nav.rewards'),
    (icon: 'account', key: 'nav.account'),
  ];

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return Container(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.line)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
      child: Row(
        children: [
          for (var i = 0; i < _tabs.length; i++)
            Expanded(
              child: _TabButton(
                icon: _tabs[i].icon,
                label: app.t(_tabs[i].key),
                selected: index == i,
                onTap: () => onSelect(i),
              ),
            ),
        ],
      ),
    );
  }
}

class _TabButton extends StatelessWidget {
  const _TabButton({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                // A filled plum pill, not an outline: a gold ring around the
                // active tab read as a stray halo and is the only gold in the
                // whole app.
                color: selected ? AppColors.plum100 : Colors.transparent,
              ),
              alignment: Alignment.center,
              child: BrandIcon(
                icon,
                size: 24,
                // Only the active tab carries the primary colour; the rest sit
                // back in a neutral grey.
                color: selected ? AppColors.plum700 : AppColors.inkFaint,
              ),
            ),
            const SizedBox(height: 1),
            // Khmer tab words are wider than their English equivalents
            // ("បញ្ជាទិញ" vs "Orders") and there is only ~72dp per tab at 360dp,
            // so the label scales down instead of clipping its last glyph.
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label,
                maxLines: 1,
                style: AppText.ui(
                  10.5,
                  selected ? 600 : 500,
                  color: selected ? AppColors.plum700 : AppColors.inkMuted,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
