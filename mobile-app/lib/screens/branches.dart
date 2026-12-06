import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

/// Every branch, with what a customer standing on the street actually needs:
/// whether it is open, the address and phone, a way to get there, and a way to
/// start an order from it.
///
/// There is no embedded map on purpose. A map SDK is megabytes, an API key and a
/// billing account; every phone already ships a better map than we would draw,
/// and `https://www.google.com/maps/search/?api=1&query=lat,lng` opens it with
/// the pin already dropped. What the app owes the customer is the *branch facts*
/// and one tap to leave — not a worse map.
class BranchesScreen extends StatefulWidget {
  const BranchesScreen({super.key, this.onOrderFrom});

  /// Called with the branch the customer chose. The caller decides what "order
  /// from here" means (Home switches the tab to Menu).
  final void Function(StoreModel store)? onOrderFrom;

  @override
  State<BranchesScreen> createState() => _BranchesScreenState();
}

class _BranchesScreenState extends State<BranchesScreen> {
  late Future<List<StoreModel>> _future = Api.instance.stores();

  Future<void> _openUrl(String? url, String failureKey) async {
    final lang = context.appLang;
    final messenger = ScaffoldMessenger.of(context);
    if (url == null) return;
    final ok = await launchUrl(
      Uri.parse(url),
      mode: LaunchMode.externalApplication,
    );
    if (!ok) {
      messenger.showSnackBar(SnackBar(content: Text(tr(failureKey, lang))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    final cart = AppScope.of(context).cart;
    return Scaffold(
      backgroundColor: AppColors.paper,
      appBar: AppBar(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(tr('branches.title', lang), style: AppText.title),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.ink),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: FutureBuilder<List<StoreModel>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          final stores = snapshot.data ?? const <StoreModel>[];
          if (stores.isEmpty) {
            return EmptyState(
              icon: 'location',
              title: tr('branches.error', lang),
              message: tr('home.storesFailed', lang),
              action: OutlineButton(
                label: tr('orders.retry', lang),
                expand: false,
                onPressed: () =>
                    setState(() => _future = Api.instance.stores()),
              ),
            );
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
            children: [
              for (final store in stores)
                _BranchCard(
                  store: store,
                  selected: cart.store?.id == store.id,
                  onCall: () =>
                      _openUrl(store.dialUrl, 'branches.callFailed'),
                  onDirections: () =>
                      _openUrl(store.directionsUrl, 'branches.mapFailed'),
                  onOrder: () {
                    cart.setStore(store);
                    final from = widget.onOrderFrom;
                    Navigator.of(context).pop();
                    from?.call(store);
                  },
                ),
            ],
          );
        },
      ),
    );
  }
}

class _BranchCard extends StatelessWidget {
  const _BranchCard({
    required this.store,
    required this.selected,
    required this.onCall,
    required this.onDirections,
    required this.onOrder,
  });

  final StoreModel store;
  final bool selected;
  final VoidCallback onCall;
  final VoidCallback onDirections;
  final VoidCallback onOrder;

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    final name = localized(store.name, store.nameKm, lang);
    final address = localized(store.address, store.addressKm, lang);
    final open = store.acceptingOrders;
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.lg),
        border: Border.all(
          color: selected ? AppColors.plum700 : AppColors.line,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text('${store.city} · $name', style: AppText.titleSm),
              ),
              _StatusPill(open: open, lang: lang),
            ],
          ),
          const SizedBox(height: 6),
          if (address.isNotEmpty)
            Text(address, style: AppText.bodySm.copyWith(height: 1.45)),
          const SizedBox(height: 4),
          Text(
            store.statusLine,
            style: AppText.caption.copyWith(
              color: open ? AppColors.inkMuted : AppColors.danger,
            ),
          ),
          if (store.phone != null) ...[
            const SizedBox(height: 2),
            Text(store.phone!, style: AppText.caption),
          ],
          const SizedBox(height: 8),
          const Divider(height: 1, color: AppColors.line),
          const SizedBox(height: 4),
          Row(
            children: [
              if (store.dialUrl != null)
                _Action(
                  icon: Icons.call_outlined,
                  label: tr('branches.call', lang),
                  onTap: onCall,
                ),
              if (store.directionsUrl != null)
                _Action(
                  icon: Icons.map_outlined,
                  label: tr('branches.directions', lang),
                  onTap: onDirections,
                ),
              const Spacer(),
              TextButton(
                onPressed: onOrder,
                child: Text(
                  tr('branches.orderHere', lang),
                  style: AppText.ui(13, 700, color: AppColors.plum700),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.open, required this.lang});

  final bool open;
  final Lang lang;

  @override
  Widget build(BuildContext context) {
    final colour = open ? AppColors.success : AppColors.danger;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: colour.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        tr(open ? 'branches.open' : 'branches.closed', lang),
        style: AppText.ui(10.5, 700, color: colour, letterSpacing: 0.4),
      ),
    );
  }
}

class _Action extends StatelessWidget {
  const _Action({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadii.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 17, color: AppColors.plum700),
            const SizedBox(width: 6),
            Text(
              label,
              style: AppText.ui(12.5, 600, color: AppColors.plum700),
            ),
          ],
        ),
      ),
    );
  }
}
