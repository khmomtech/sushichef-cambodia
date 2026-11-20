import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../api.dart';
import '../realtime.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

const _pickupFlow = <({String status, String label, String icon, String hint})>[
  (
    status: 'CONFIRMED',
    label: 'Order confirmed',
    icon: 'receipt',
    hint: 'The store has your order.',
  ),
  (
    status: 'PREPARING',
    label: 'In the kitchen',
    icon: 'preparing',
    hint: 'Our chefs are rolling it now.',
  ),
  (
    status: 'READY',
    label: 'Ready for pickup',
    icon: 'ready',
    hint: 'Come to the counter and show your code.',
  ),
  (
    status: 'COMPLETED',
    label: 'Collected',
    icon: 'delivered',
    hint: 'Enjoy — thanks for ordering.',
  ),
];

const _deliveryFlow =
    <({String status, String label, String icon, String hint})>[
      (
        status: 'CONFIRMED',
        label: 'Order confirmed',
        icon: 'receipt',
        hint: 'The store has your order.',
      ),
      (
        status: 'PREPARING',
        label: 'In the kitchen',
        icon: 'preparing',
        hint: 'Our chefs are rolling it now.',
      ),
      (
        status: 'READY',
        label: 'Packed',
        icon: 'ready',
        hint: 'Waiting for the rider.',
      ),
      (
        status: 'DELIVERING',
        label: 'On the way',
        icon: 'delivery',
        hint: 'Your rider is heading over.',
      ),
      (
        status: 'COMPLETED',
        label: 'Delivered',
        icon: 'delivered',
        hint: 'Enjoy — thanks for ordering.',
      ),
    ];

class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({
    super.key,
    this.orderId,
    this.initial,
    this.isNew = false,
  });

  final String? orderId;
  final OrderModel? initial;
  final bool isNew;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  OrderModel? _order;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _order = widget.initial;
    if (_order == null) _load();
    // Pushed, not polled: the open screen moves the moment the kitchen does.
    OrderFeed.instance.addListener(_onFeedEvent);
  }

  @override
  void dispose() {
    OrderFeed.instance.removeListener(_onFeedEvent);
    super.dispose();
  }

  void _onFeedEvent() {
    final current = _order;
    if (!mounted || current == null) return;
    final fresh = OrderFeed.instance.latest(current.id);
    if (fresh == null || fresh.status == current.status) return;
    setState(() => _order = fresh);
  }

  Future<void> _load() async {
    final id = widget.orderId;
    if (id == null) return;
    try {
      final order = await Api.instance.orderById(id);
      if (!mounted) return;
      setState(() {
        _order = order;
        _error = null;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error.message);
    }
  }

  Future<void> _cancel() async {
    final order = _order;
    if (order == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('Cancel this order?', style: AppText.title),
        content: Text(
          '${order.code} will be cancelled and any wallet payment refunded.',
          style: AppText.body,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(
              'Keep it',
              style: AppText.ui(14, 600, color: AppColors.inkMuted),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(
              'Cancel order',
              style: AppText.ui(14, 600, color: AppColors.danger),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    setState(() => _busy = true);
    try {
      final updated = await Api.instance.cancelOrder(order.id);
      if (!mounted) return;
      setState(() => _order = updated);
      // Cancelled on the server; a failed /me must not surface as "Cancel failed".
      try {
        await AppScope.of(context).session.refresh();
      } catch (_) {}
    } on ApiException catch (error) {
      if (!mounted) return;
      showAppSnack(context, error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _order;

    return Scaffold(
      backgroundColor: AppColors.paper,
      appBar: AppBar(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(order?.code ?? 'Order', style: AppText.title),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.ink),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: order == null
          ? Center(
              child: _error == null
                  ? const CircularProgressIndicator(color: AppColors.plum700)
                  : EmptyState(
                      icon: 'cancel',
                      title: 'Order unavailable',
                      message: _error!,
                      action: OutlineButton(
                        label: 'Retry',
                        onPressed: _load,
                        expand: false,
                      ),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
              children: [
                if (widget.isNew) const _SuccessBanner(),
                _OrderHeader(order: order),
                if (order.isPickup && order.isActive)
                  _PickupCodeCard(order: order),
                const SizedBox(height: 16),
                if (order.status == 'CANCELLED')
                  _CancelledCard(order: order)
                else
                  _Timeline(order: order),
                const Hairline(vertical: 18),
                Text('YOUR ORDER', style: AppText.displayMd),
                const SizedBox(height: 8),
                for (final line in order.items)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${line.quantity}×',
                          style: AppText.ui(
                            13.5,
                            600,
                            color: AppColors.plum700,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(line.name, style: AppText.ui(14.5, 500)),
                              if (line.note != null &&
                                  line.note!.trim().isNotEmpty)
                                Text(
                                  '“${line.note!.trim()}”',
                                  style: AppText.caption.copyWith(
                                    fontStyle: FontStyle.italic,
                                  ),
                                ),
                            ],
                          ),
                        ),
                        Text(
                          formatMoney(line.lineTotalCents),
                          style: AppText.ui(13.5, 500),
                        ),
                      ],
                    ),
                  ),
                const Hairline(vertical: 12),
                _summaryRow('Subtotal', formatMoney(order.subtotalCents)),
                const SizedBox(height: 6),
                _summaryRow(
                  'Delivery fee',
                  formatMoney(order.deliveryFeeCents),
                ),
                const SizedBox(height: 6),
                _summaryRow('Tax', formatMoney(order.taxCents)),
                const SizedBox(height: 10),
                _summaryRow(
                  'Total',
                  formatMoney(order.totalCents),
                  emphasis: true,
                ),
                if (order.paidWithBalance) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      const BrandIcon('wallet', size: 16),
                      const SizedBox(width: 6),
                      Text(
                        'Paid from Sushi Club balance',
                        style: AppText.caption,
                      ),
                    ],
                  ),
                ],
                const Hairline(vertical: 18),
                _InfoRow(
                  icon: 'location',
                  label: order.storeName,
                  value: order.storeAddress,
                ),
                if (order.address != null)
                  _InfoRow(
                    icon: 'delivery',
                    label: 'Deliver to',
                    value: order.address!,
                  ),
                _InfoRow(
                  icon: order.isPickup ? 'pickup' : 'delivery',
                  label: order.isPickup ? 'Pickup order' : 'Delivery order',
                  value: formatDateTime(order.createdAt),
                ),
                if (order.note != null && order.note!.trim().isNotEmpty)
                  _InfoRow(
                    icon: 'kitchen',
                    label: 'Kitchen note',
                    value: order.note!,
                  ),
                const SizedBox(height: 20),
                if (order.canCancel) ...[
                  const SizedBox(height: 10),
                  TextButton(
                    onPressed: _busy ? null : _cancel,
                    child: Text(
                      'Cancel order',
                      style: AppText.ui(13.5, 600, color: AppColors.danger),
                    ),
                  ),
                ],
              ],
            ),
    );
  }

  Widget _summaryRow(String label, String value, {bool emphasis = false}) {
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

class _SuccessBanner extends StatelessWidget {
  const _SuccessBanner();

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.plum700,
        borderRadius: BorderRadius.circular(AppRadii.md),
      ),
      child: Row(
        children: [
          Container(
            width: 26,
            height: 26,
            decoration: const BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.check_rounded,
              size: 18,
              color: AppColors.plum700,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Order placed',
                  style: AppText.ui(15, 600, color: Colors.white),
                ),
                const SizedBox(height: 2),
                Text(
                  'Follow the status below — it updates as your order moves.',
                  style: AppText.ui(
                    12.5,
                    400,
                    color: Colors.white.withValues(alpha: 0.85),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderHeader extends StatelessWidget {
  const _OrderHeader({required this.order});

  final OrderModel order;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                order.isPickup ? 'PICKUP' : 'DELIVERY',
                style: AppText.eyebrow.copyWith(color: AppColors.plum700),
              ),
              const SizedBox(height: 4),
              Text(AppText.upper(order.code), style: AppText.displayLg),
            ],
          ),
        ),
        StatusPill(status: order.status),
      ],
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.order});

  final OrderModel order;

  @override
  Widget build(BuildContext context) {
    final flow = order.isPickup ? _pickupFlow : _deliveryFlow;
    final currentIndex = flow.indexWhere((step) => step.status == order.status);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        children: [
          for (var i = 0; i < flow.length; i++)
            _TimelineStep(
              step: flow[i],
              done: i <= currentIndex,
              current: i == currentIndex,
              isLast: i == flow.length - 1,
            ),
        ],
      ),
    );
  }
}

class _TimelineStep extends StatelessWidget {
  const _TimelineStep({
    required this.step,
    required this.done,
    required this.current,
    required this.isLast,
  });

  final ({String status, String label, String icon, String hint}) step;
  final bool done;
  final bool current;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final active = done;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: active ? AppColors.plum100 : AppColors.paper,
                  border: Border.all(
                    color: active ? AppColors.plum700 : AppColors.line,
                    width: active ? 1.4 : 1,
                  ),
                ),
                alignment: Alignment.center,
                child: Opacity(
                  opacity: active ? 1 : 0.35,
                  child: BrandIcon(step.icon, size: 17),
                ),
              ),
              if (!isLast)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 3),
                    color: active ? AppColors.plum100 : AppColors.line,
                  ),
                ),
            ],
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 14, top: 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    step.label,
                    style: AppText.ui(
                      14,
                      current ? 600 : 500,
                      color: active ? AppColors.ink : AppColors.inkFaint,
                    ),
                  ),
                  if (current) ...[
                    const SizedBox(height: 2),
                    Text(step.hint, style: AppText.caption),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PickupCodeCard extends StatelessWidget {
  const _PickupCodeCard({required this.order});

  final OrderModel order;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.lg),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(AppRadii.sm),
            ),
            child: QrImageView(
              data: order.code,
              size: 92,
              gapless: true,
              backgroundColor: Colors.white,
              eyeStyle: const QrEyeStyle(
                eyeShape: QrEyeShape.square,
                color: AppColors.ink,
              ),
              dataModuleStyle: const QrDataModuleStyle(
                dataModuleShape: QrDataModuleShape.square,
                color: AppColors.ink,
              ),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Show this at the counter', style: AppText.titleSm),
                const SizedBox(height: 4),
                Text(
                  order.code,
                  style: AppText.ui(
                    15,
                    700,
                    color: AppColors.plum700,
                  ).copyWith(letterSpacing: 1.2),
                ),
                const SizedBox(height: 4),
                Text(
                  'Staff scan it to hand over your order.',
                  style: AppText.caption,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CancelledCard extends StatelessWidget {
  const _CancelledCard({required this.order});

  final OrderModel order;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.danger.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.danger.withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          const BrandIcon('cancel', size: 26),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Order cancelled', style: AppText.titleSm),
                const SizedBox(height: 2),
                Text(
                  order.paidWithBalance
                      ? 'Your wallet payment has been refunded.'
                      : 'Nothing was charged for this order.',
                  style: AppText.caption,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final String icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          BrandIcon(icon, size: 19),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: AppText.label),
                const SizedBox(height: 2),
                Text(value, style: AppText.bodySm),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
