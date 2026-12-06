import 'package:flutter/material.dart';

import '../alerts.dart';
import '../api.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets.dart';
import 'order_detail.dart';

/// The Updates page — what the header bell opens.
///
/// A page rather than a sheet: the list is something a customer scrolls back
/// through ("did the kitchen say anything?"), and a half-height sheet with a
/// drag handle is for one quick choice, not reading.
class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  /// Rows that were unread when the page opened. The model is marked read
  /// immediately so the badge clears, but the dots stay for this visit: a list
  /// that erases its own "new" marks the instant you look at it cannot be
  /// scanned for what changed.
  late final Set<OrderAlert> _wasUnread = AlertFeed.instance.alerts
      .where((alert) => !alert.read)
      .toSet();

  @override
  void initState() {
    super.initState();
    AlertFeed.instance.markAllRead();
  }

  Future<void> _open(OrderAlert alert) async {
    if (alert.orderId.isEmpty) return;
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final lang = context.appLang;
    try {
      final order = await Api.instance.orderById(alert.orderId);
      if (!mounted) return;
      await navigator.push(
        MaterialPageRoute<void>(
          builder: (_) => OrderDetailScreen(initial: order),
        ),
      );
    } on ApiException {
      // The order can be gone (deleted account) or unreachable; either way the
      // row stays where it is and says so instead of opening a dead screen.
      if (!mounted) return;
      messenger.showSnackBar(
        SnackBar(content: Text(tr('alerts.openFailed', lang))),
      );
    }
  }

  String _dayLabel(BuildContext context, DateTime day) {
    final lang = context.appLang;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    if (day == today) return tr('alerts.today', lang);
    if (day == today.subtract(const Duration(days: 1))) {
      return tr('alerts.yesterday', lang);
    }
    return '${day.day}/${day.month}/${day.year}';
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    return Scaffold(
      backgroundColor: AppColors.paper,
      appBar: AppBar(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(tr('alerts.title', lang), style: AppText.title),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.ink),
          onPressed: () => Navigator.of(context).pop(),
        ),
        actions: [
          ListenableBuilder(
            listenable: AlertFeed.instance,
            builder: (context, _) {
              if (AlertFeed.instance.isEmpty) return const SizedBox.shrink();
              return TextButton(
                onPressed: AlertFeed.instance.clear,
                child: Text(
                  tr('alerts.clearAll', lang),
                  style: AppText.ui(13, 600, color: AppColors.inkMuted),
                ),
              );
            },
          ),
        ],
      ),
      body: ListenableBuilder(
        listenable: AlertFeed.instance,
        builder: (context, _) {
          final groups = AlertFeed.instance.byDay();
          if (groups.isEmpty) {
            return EmptyState(
              icon: 'orders',
              title: tr('alerts.empty', lang),
              message: tr('alerts.emptyHint', lang),
            );
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
            children: [
              for (final group in groups) ...[
                Padding(
                  padding: const EdgeInsets.only(top: 12, bottom: 6),
                  child: Text(
                    _dayLabel(context, group.day),
                    style: AppText.eyebrow.copyWith(color: AppColors.inkMuted),
                  ),
                ),
                for (final alert in group.items)
                  Dismissible(
                    key: ValueKey(
                      '${alert.code}-${alert.at.toIso8601String()}',
                    ),
                    direction: DismissDirection.endToStart,
                    background: Container(
                      alignment: Alignment.centerRight,
                      padding: const EdgeInsets.only(right: 18),
                      decoration: BoxDecoration(
                        color: AppColors.danger,
                        borderRadius: BorderRadius.circular(AppRadii.md),
                      ),
                      child: const Icon(
                        Icons.delete_outline,
                        color: Colors.white,
                      ),
                    ),
                    onDismissed: (_) => AlertFeed.instance.remove(alert),
                    child: _AlertRow(
                      alert: alert,
                      unread: _wasUnread.contains(alert),
                      onTap: () => _open(alert),
                    ),
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _AlertRow extends StatelessWidget {
  const _AlertRow({
    required this.alert,
    required this.unread,
    required this.onTap,
  });

  final OrderAlert alert;
  final bool unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    final clock =
        '${alert.at.hour.toString().padLeft(2, '0')}:'
        '${alert.at.minute.toString().padLeft(2, '0')}';
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 4, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 6, right: 10),
              child: Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  // A read row keeps the space so the text does not shift.
                  color: unread ? AppColors.plum700 : Colors.transparent,
                ),
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    statusLabel(alert.status, lang),
                    style: unread
                        ? AppText.titleSm
                        : AppText.titleSm.copyWith(
                            color: AppColors.inkMuted,
                            fontWeight: FontWeight.w500,
                          ),
                  ),
                  const SizedBox(height: 2),
                  Text('${alert.code} · $clock', style: AppText.caption),
                ],
              ),
            ),
            if (alert.orderId.isNotEmpty)
              const Icon(
                Icons.chevron_right,
                size: 20,
                color: AppColors.inkFaint,
              ),
          ],
        ),
      ),
    );
  }
}
