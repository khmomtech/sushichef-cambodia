import 'package:flutter/material.dart';

import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'order_detail.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.onReorder});

  final Future<void> Function(List<OrderLineModel> lines) onReorder;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  Future<List<OrderModel>>? _future;
  int _segment = 0; // 0 = active, 1 = past
  bool _booted = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_booted) return;
    _booted = true;
    _load();
  }

  void _load() {
    final session = AppScope.of(context).session;
    setState(() {
      _future = session.isSignedIn
          ? Api.instance.orders()
          : Future<List<OrderModel>>.value(const <OrderModel>[]);
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.of(context).session;

    if (!session.isSignedIn) {
      // The heading and brand bar belong to the screen, not to the loaded
      // state: signed out, this used to render an empty-state card alone with
      // no "YOUR ORDERS" and no logo.
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 14, 20, 0),
            child: BrandBar(page: 'orders'),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
            child: Text(
              tr('orders.title', context.appLang),
              style: AppText.displayXl,
            ),
          ),
          const Expanded(
            child: Center(
              child: EmptyState(
                icon: 'orders',
                title: 'No orders yet',
                message:
                    'Sign in from the Account tab — phone or Telegram — to see your order history.',
              ),
            ),
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
          child: const BrandBar(page: 'orders'),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  tr('orders.title', context.appLang),
                  style: AppText.displayXl,
                ),
              ),
              IconButton(
                onPressed: _load,
                icon: const Icon(
                  Icons.refresh,
                  size: 20,
                  color: AppColors.inkMuted,
                ),
                tooltip: 'Refresh',
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: _Segmented(
            index: _segment,
            onChanged: (index) => setState(() => _segment = index),
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: FutureBuilder<List<OrderModel>>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.plum700),
                );
              }
              if (snapshot.hasError) {
                final error = snapshot.error;
                return EmptyState(
                  icon: 'cancel',
                  title: 'Could not load orders',
                  message: error is ApiException
                      ? error.message
                      : 'Unknown error',
                  action: OutlineButton(
                    label: tr('orders.retry', context.appLang),
                    onPressed: _load,
                    expand: false,
                  ),
                );
              }

              final all = snapshot.data ?? const <OrderModel>[];
              final orders = _segment == 0
                  ? all.where((o) => o.isActive).toList()
                  : all.where((o) => !o.isActive).toList();

              if (orders.isEmpty) {
                return EmptyState(
                  icon: 'orders',
                  title: _segment == 0
                      ? tr('orders.emptyActiveTitle', context.appLang)
                      : tr('orders.emptyPastTitle', context.appLang),
                  message: _segment == 0
                      ? tr('orders.emptyActive', context.appLang)
                      : tr('orders.emptyPastBody', context.appLang),
                );
              }

              return RefreshIndicator(
                onRefresh: () async => _load(),
                color: AppColors.plum700,
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
                  itemCount: orders.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (context, index) => _OrderCard(
                    order: orders[index],
                    onReorder: () => widget.onReorder(orders[index].items),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _Segmented extends StatelessWidget {
  const _Segmented({required this.index, required this.onChanged});

  final int index;
  final ValueChanged<int> onChanged;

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
          for (var i = 0; i < 2; i++)
            Expanded(
              child: Material(
                color: index == i ? AppColors.surface : Colors.transparent,
                borderRadius: BorderRadius.circular(AppRadii.sm),
                child: InkWell(
                  borderRadius: BorderRadius.circular(AppRadii.sm),
                  onTap: () => onChanged(i),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 9),
                    child: Center(
                      child: Text(
                        i == 0
                            ? tr('orders.active', context.appLang)
                            : tr('orders.past', context.appLang),
                        style: AppText.ui(
                          13.5,
                          600,
                          color: index == i
                              ? AppColors.plum700
                              : AppColors.inkMuted,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onReorder});

  final OrderModel order;
  final VoidCallback onReorder;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.md),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => OrderDetailScreen(orderId: order.id),
          ),
        ),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppRadii.md),
            border: Border.all(color: AppColors.line),
          ),
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      order.code,
                      style: AppText.ui(15, 600, letterSpacing: 0.4),
                    ),
                  ),
                  StatusPill(status: order.status),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  BrandIcon(order.isPickup ? 'pickup' : 'delivery', size: 16),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      '${order.isPickup ? 'Pickup' : 'Delivery'} · ${order.storeName} · ${formatDay(order.createdAt)}',
                      style: AppText.caption,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                order.items
                    .map((line) => '${line.quantity}× ${line.name}')
                    .join(' · '),
                style: AppText.bodySm,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Text(formatMoney(order.totalCents), style: AppText.price),
                  const Spacer(),
                  if (!order.isActive)
                    TextButton(
                      onPressed: onReorder,
                      child: Text(
                        tr('orders.reorder', context.appLang),
                        style: AppText.ui(13, 600, color: AppColors.plum700),
                      ),
                    ),
                  if (order.isActive)
                    TextAction(
                      tr('orders.track', context.appLang),
                      onTap: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) =>
                                OrderDetailScreen(orderId: order.id),
                          ),
                        );
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
