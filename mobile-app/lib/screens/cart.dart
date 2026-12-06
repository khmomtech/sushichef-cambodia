import 'package:flutter/material.dart';

import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'login.dart';
import 'order_detail.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key, required this.onOrderPlaced});

  final VoidCallback onOrderPlaced;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);

    return ListenableBuilder(
      listenable: app.cart,
      builder: (context, _) {
        final cart = app.cart;
        final totals = cart.totals;

        return Scaffold(
          backgroundColor: AppColors.paper,
          appBar: AppBar(
            backgroundColor: AppColors.paper,
            surfaceTintColor: Colors.transparent,
            elevation: 0,
            title: Text(
              tr('cart.title', context.appLang),
              style: AppText.title,
            ),
            leading: IconButton(
              icon: const Icon(Icons.arrow_back, color: AppColors.ink),
              onPressed: () => Navigator.of(context).pop(),
            ),
            actions: [
              if (!cart.isEmpty)
                TextButton(
                  onPressed: cart.clear,
                  child: Text(
                    tr('cart.clear', context.appLang),
                    style: AppText.ui(13, 600, color: AppColors.inkMuted),
                  ),
                ),
            ],
          ),
          body: cart.isEmpty
              ? EmptyState(
                  icon: 'cart',
                  title: tr('cart.emptyTitle', context.appLang),
                  message: tr('cart.emptyMessage', context.appLang),
                  action: OutlineButton(
                    label: tr('cart.browse', context.appLang),
                    onPressed: () => Navigator.of(context).pop(),
                    expand: false,
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
                  children: [
                    _ModeToggle(cart: cart),
                    const SizedBox(height: 16),
                    for (final line in cart.lines)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: _CartLineRow(line: line, cart: cart),
                      ),
                    if (cart.store != null) ...[
                      const Hairline(vertical: 12),
                      Row(
                        children: [
                          const BrandIcon('location', size: 20),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              fill(
                                tr(
                                  cart.isDelivery
                                      ? 'cart.deliverFrom'
                                      : 'cart.pickupAt',
                                  context.appLang,
                                ),
                                {
                                  'store':
                                      '${cart.store!.city} · ${cart.store!.name}',
                                },
                              ),
                              style: AppText.bodySm.copyWith(
                                color: AppColors.ink,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                    const Hairline(vertical: 12),
                    _TotalsCard(totals: totals),
                  ],
                ),
          bottomNavigationBar: cart.isEmpty
              ? null
              : SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
                    child: PrimaryButton(
                      label: fill(tr('cart.continue', context.appLang), {
                        'total': formatMoney(totals.totalCents),
                      }),
                      onPressed: () => _startCheckout(context, app, cart),
                    ),
                  ),
                ),
        );
      },
    );
  }

  Future<void> _startCheckout(
    BuildContext context,
    AppState app,
    CartController cart,
  ) async {
    if (!app.session.isSignedIn) {
      await Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => const LoginScreen()));
      if (!app.session.isSignedIn) return;
    }
    if (!context.mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CheckoutScreen(onOrderPlaced: onOrderPlaced),
      ),
    );
  }
}

class _ModeToggle extends StatelessWidget {
  const _ModeToggle({required this.cart});

  final CartController cart;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppColors.plum50,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.plum100),
      ),
      child: Row(
        children: [
          Expanded(
            child: _segment(
              tr('cart.pickup', context.appLang),
              'PICKUP',
              'pickup',
            ),
          ),
          Expanded(
            child: _segment(
              tr('cart.delivery', context.appLang),
              'DELIVERY',
              'delivery',
            ),
          ),
        ],
      ),
    );
  }

  Widget _segment(String label, String mode, String icon) {
    final selected = cart.mode == mode;
    return Material(
      color: selected ? AppColors.surface : Colors.transparent,
      borderRadius: BorderRadius.circular(AppRadii.sm),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.sm),
        onTap: () => cart.setMode(mode),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              BrandIcon(icon, size: 20),
              const SizedBox(width: 8),
              Text(
                label,
                style: AppText.ui(
                  13.5,
                  600,
                  color: selected ? AppColors.plum700 : AppColors.inkMuted,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CartLineRow extends StatelessWidget {
  const _CartLineRow({required this.line, required this.cart});

  final CartLine line;
  final CartController cart;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          DishThumb(
            imageKey: line.item.imageKey,
            imageUrl: line.item.imageUrl,
            size: 62,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  line.item.name,
                  style: AppText.titleSm,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(formatMoney(line.item.priceCents), style: AppText.caption),
                if (line.note != null && line.note!.trim().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    '“${line.note!.trim()}”',
                    style: AppText.caption.copyWith(
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              QtyStepper(
                quantity: line.quantity,
                compact: true,
                onMinus: () => cart.decrement(line.item.id),
                onPlus: () => cart.increment(line.item.id),
              ),
              const SizedBox(height: 6),
              Text(
                formatMoney(line.lineTotalCents),
                style: AppText.ui(13.5, 600),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TotalsCard extends StatelessWidget {
  const _TotalsCard({required this.totals});

  final CartTotals totals;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        children: [
          _row(
            tr('cart.subtotal', context.appLang),
            formatMoney(totals.subtotalCents),
          ),
          const SizedBox(height: 8),
          _row(
            tr('cart.deliveryFee', context.appLang),
            formatMoney(totals.deliveryFeeCents),
          ),
          const SizedBox(height: 8),
          _row(tr('cart.tax', context.appLang), formatMoney(totals.taxCents)),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Divider(height: 1, color: AppColors.line),
          ),
          _row(
            tr('cart.total', context.appLang),
            formatMoney(totals.totalCents),
            emphasis: true,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              const BrandIcon('points', size: 16),
              const SizedBox(width: 6),
              Text(
                fill(tr('cart.earn', context.appLang), {
                  'points': '${totals.pointsEarned}',
                }),
                style: AppText.caption,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _row(String label, String value, {bool emphasis = false}) {
    return Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: emphasis ? AppText.ui(15, 600) : AppText.bodySm,
          ),
        ),
        Text(
          value,
          style: emphasis
              ? AppText.price.copyWith(fontSize: 18)
              : AppText.ui(13.5, 500, color: AppColors.ink),
        ),
      ],
    );
  }
}

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.onOrderPlaced});

  final VoidCallback onOrderPlaced;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  final _note = TextEditingController();
  bool _payWithBalance = false;
  bool _submitting = false;
  bool _prefilled = false;

  /// Held across retries of one checkout so the server can dedupe them.
  String? _idempotencyKey;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_prefilled) return;
    _prefilled = true;
    final user = AppScope.of(context).session.user;
    if (user != null) {
      _name.text = user.name ?? '';
      _phone.text = user.phone ?? '';
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _address.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _placeOrder() async {
    final app = AppScope.of(context);
    final cart = app.cart;
    final session = app.session;

    if (_name.text.trim().isEmpty) {
      showAppSnack(context, tr('cart.needName', context.appLang));
      return;
    }
    if (_phone.text.trim().length < 6) {
      showAppSnack(context, tr('cart.needPhone', context.appLang));
      return;
    }
    if (cart.isDelivery && _address.text.trim().isEmpty) {
      showAppSnack(context, tr('cart.needAddress', context.appLang));
      return;
    }
    if (cart.store == null) {
      showAppSnack(context, tr('cart.needStore', context.appLang));
      return;
    }

    setState(() => _submitting = true);
    // One key per checkout attempt. Retrying after a timeout reuses it, so a
    // request that did reach the server is replayed instead of ordered twice.
    final key = _idempotencyKey ??= newIdempotencyKey();
    try {
      final order = await Api.instance.createOrder(
        mode: cart.mode,
        storeId: cart.store!.id,
        contactName: _name.text.trim(),
        contactPhone: _phone.text.trim(),
        address: cart.isDelivery ? _address.text.trim() : null,
        note: _note.text.trim().isEmpty ? null : _note.text.trim(),
        payWithBalance: _payWithBalance,
        idempotencyKey: key,
        items: cart.toRequest(),
      );

      _idempotencyKey = null;
      cart.clear();
      widget.onOrderPlaced();
      // The order exists on the server now. Re-reading /me is a nicety, so a
      // failed refresh must not fall into the catch below and tell the customer
      // their order failed (it also used to skip the confirmation screen).
      try {
        await session.refresh();
      } catch (_) {}

      if (!mounted) return;
      // Drop both the checkout and the (now empty) cart route, so back from the
      // confirmation returns to the shell instead of an empty cart.
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute<void>(
          builder: (_) => OrderDetailScreen(initial: order, isNew: true),
        ),
        (route) => route.isFirst,
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      final opensAt = error.detail?['opensAt'] as String?;
      final closesAt = error.detail?['closesAt'] as String?;
      final message = switch (error.code) {
        'insufficient_balance' => tr('cart.errInsufficient', context.appLang),
        'address_required' => tr('cart.needAddress', context.appLang),
        'item_unavailable' => tr('cart.errSoldOut', context.appLang),
        'price_on_request' => tr('cart.errPriceOnRequest', context.appLang),
        'store_closed' when error.detail?['reason'] == 'last_order_passed' =>
          fill(tr('cart.errLastOrder', context.appLang), {
            'time': '${error.detail?['lastOrderAt']}',
            'opensAt': opensAt ?? '?',
          }),
        'store_closed' => fill(tr('cart.errClosed', context.appLang), {
          'opensAt': opensAt ?? '?',
          'closesAt': closesAt ?? '?',
        }),
        // An unexpected failure: the message is the server's or Dio's own text
        // and is not translated. Stated in the commit, not hidden here.
        _ => error.message,
      };
      showAppSnack(context, message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final cart = app.cart;
    final totals = cart.totals;
    final balance = app.session.user?.balanceCents ?? 0;

    return Scaffold(
      backgroundColor: AppColors.paper,
      appBar: AppBar(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(
          tr(
            cart.isDelivery ? 'cart.deliveryDetails' : 'cart.pickupDetails',
            context.appLang,
          ),
          style: AppText.title,
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.ink),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          _field(
            label: tr('cart.fullName', context.appLang),
            controller: _name,
            hint: 'Sokha Chea',
          ),
          _field(
            label: tr('cart.phone', context.appLang),
            controller: _phone,
            hint: '+855 12 345 678',
            keyboard: TextInputType.phone,
          ),
          if (cart.isDelivery)
            _field(
              label: tr('cart.address', context.appLang),
              controller: _address,
              hint: 'Street, sangkat, khan',
              maxLines: 2,
            ),
          _field(
            label: tr('cart.note', context.appLang),
            controller: _note,
            hint: 'Allergies, cutlery…',
            maxLines: 2,
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(AppRadii.md),
              border: Border.all(color: AppColors.line),
            ),
            child: Column(
              children: [
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _payWithBalance,
                  onChanged: balance < totals.totalCents
                      ? null
                      : (value) => setState(() => _payWithBalance = value),
                  activeThumbColor: AppColors.plum700,
                  title: Text(
                    tr('cart.payBalance', context.appLang),
                    style: AppText.titleSm,
                  ),
                  subtitle: Text(
                    fill(
                      tr(
                        balance < totals.totalCents
                            ? 'cart.balanceShort'
                            : 'cart.balance',
                        context.appLang,
                      ),
                      {'amount': formatMoney(balance)},
                    ),
                    style: AppText.caption,
                  ),
                ),
                const Divider(height: 1, color: AppColors.line),
                const SizedBox(height: 10),
                Row(
                  children: [
                    const BrandIcon('kitchen', size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        cart.isDelivery
                            ? tr('cart.timingDelivery', context.appLang)
                            : fill(tr('cart.timingPickup', context.appLang), {
                                'store': cart.store?.name ?? 'the store',
                              }),
                        style: AppText.caption,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          _TotalsCard(totals: totals),
        ],
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
          child: PrimaryButton(
            label: fill(tr('cart.placeOrder', context.appLang), {
              'total': formatMoney(totals.totalCents),
            }),
            loading: _submitting,
            onPressed: _submitting ? null : _placeOrder,
          ),
        ),
      ),
    );
  }

  Widget _field({
    required String label,
    required TextEditingController controller,
    String? hint,
    TextInputType? keyboard,
    int maxLines = 1,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: AppText.label),
          const SizedBox(height: 6),
          TextField(
            controller: controller,
            keyboardType: keyboard,
            maxLines: maxLines,
            style: AppText.ui(14.5, 400),
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: AppText.bodySm,
              filled: true,
              fillColor: AppColors.surface,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14,
                vertical: 14,
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppRadii.md),
                borderSide: const BorderSide(color: AppColors.line),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppRadii.md),
                borderSide: const BorderSide(
                  color: AppColors.plum700,
                  width: 1.4,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
