import 'package:flutter/material.dart';

import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

class RewardsScreen extends StatefulWidget {
  const RewardsScreen({super.key});

  @override
  State<RewardsScreen> createState() => _RewardsScreenState();
}

class _RewardsScreenState extends State<RewardsScreen> {
  Future<RewardsResponse>? _future;
  final Set<String> _redeeming = <String>{};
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
    if (!session.isSignedIn) {
      _future = null;
      return;
    }
    setState(() {
      _future = Api.instance.rewards();
    });
  }

  Future<void> _redeem(Reward reward) async {
    final app = AppScope.of(context);
    setState(() => _redeeming.add(reward.id));
    try {
      final result = await Api.instance.redeem(reward.id);
      app.session.applyUser(result.user);
      if (!mounted) return;
      _load();
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(
            tr('rewards.unlocked', context.appLang),
            style: AppText.title,
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(reward.title, style: AppText.body),
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 14),
                decoration: BoxDecoration(
                  color: AppColors.plum50,
                  borderRadius: BorderRadius.circular(AppRadii.md),
                ),
                alignment: Alignment.center,
                child: Text(
                  result.redemption.code,
                  style: AppText.ui(
                    18,
                    700,
                    letterSpacing: 2,
                    color: AppColors.plum700,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Text(
                tr('rewards.showCode', context.appLang),
                style: AppText.caption,
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: Text(
                tr('rewards.done', context.appLang),
                style: AppText.ui(14, 600, color: AppColors.plum700),
              ),
            ),
          ],
        ),
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      showAppSnack(context, error.message);
    } finally {
      if (mounted) setState(() => _redeeming.remove(reward.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = AppScope.of(context).session;

    if (!session.isSignedIn) {
      return EmptyState(
        icon: 'rewards',
        title: tr('rewards.joinTitle', context.appLang),
        message: tr('rewards.joinBody', context.appLang),
      );
    }

    return FutureBuilder<RewardsResponse>(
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
            title: tr('rewards.unavailable', context.appLang),
            message: error is ApiException
                ? error.message
                : tr('rewards.unknown', context.appLang),
            action: OutlineButton(
              label: tr('orders.retry', context.appLang),
              onPressed: _load,
              expand: false,
            ),
          );
        }

        final data = snapshot.data;
        final points = data?.points ?? session.user?.points ?? 0;
        final rewards = data?.rewards ?? const <Reward>[];
        final redemptions = data?.redemptions ?? const <Redemption>[];

        return RefreshIndicator(
          onRefresh: () async => _load(),
          color: AppColors.plum700,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
            children: [
              const BrandBar(page: 'rewards'),
              Text('SUSHI CLUB', style: AppText.displayXl),
              const SizedBox(height: 4),
              Text(tr('rewards.pitch', context.appLang), style: AppText.body),
              const SizedBox(height: 16),
              _PointsCard(
                points: points,
                balanceCents: session.user?.balanceCents ?? 0,
              ),
              const SizedBox(height: 22),
              SectionHeader(title: tr('rewards.redeemHeader', context.appLang)),
              const SizedBox(height: 6),
              for (final reward in rewards)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: _RewardRow(
                    reward: reward,
                    points: points,
                    busy: _redeeming.contains(reward.id),
                    onRedeem: () => _redeem(reward),
                  ),
                ),
              if (redemptions.isNotEmpty) ...[
                const Hairline(vertical: 18),
                SectionHeader(
                  title: tr('rewards.codesHeader', context.appLang),
                ),
                const SizedBox(height: 6),
                for (final redemption in redemptions)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(AppRadii.md),
                        border: Border.all(color: AppColors.line),
                      ),
                      child: Row(
                        children: [
                          const BrandIcon('coupon', size: 22),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(redemption.title, style: AppText.titleSm),
                                const SizedBox(height: 2),
                                Text(
                                  '${redemption.code} · ${formatDay(redemption.createdAt)}',
                                  style: AppText.caption,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _PointsCard extends StatelessWidget {
  const _PointsCard({required this.points, required this.balanceCents});

  final int points;
  final int balanceCents;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppRadii.lg),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.plum900, AppColors.plum700],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 26,
                height: 26,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                ),
                alignment: Alignment.center,
                child: const BrandIcon('membership', size: 14),
              ),
              const SizedBox(width: 8),
              Text(
                tr('home.member', context.appLang),
                style: AppText.ui(
                  10.5,
                  600,
                  letterSpacing: 1.6,
                  color: Colors.white,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '$points',
                style: AppText.ui(
                  46,
                  700,
                  height: 1.0,
                  letterSpacing: -1.5,
                  color: Colors.white,
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(left: 8, bottom: 6),
                child: Text(
                  tr('rewards.points', context.appLang),
                  style: const TextStyle(color: Colors.white, fontSize: 15),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(height: 1, color: Colors.white.withValues(alpha: 0.2)),
          const SizedBox(height: 14),
          Row(
            children: [
              Text(
                tr('rewards.cashBalance', context.appLang),
                style: AppText.ui(
                  12.5,
                  400,
                  color: Colors.white.withValues(alpha: 0.8),
                ),
              ),
              const SizedBox(width: 10),
              Text(
                formatMoney(balanceCents),
                style: AppText.ui(15, 600, color: Colors.white),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _RewardRow extends StatelessWidget {
  const _RewardRow({
    required this.reward,
    required this.points,
    required this.busy,
    required this.onRedeem,
  });

  final Reward reward;
  final int points;
  final bool busy;
  final VoidCallback onRedeem;

  @override
  Widget build(BuildContext context) {
    final affordable = points >= reward.pointsCost;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.md),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: affordable ? AppColors.plum50 : AppColors.paper,
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Opacity(
              opacity: affordable ? 1 : 0.4,
              child: BrandIcon(
                reward.kind == 'FREE_ITEM' ? 'gift' : 'coupon',
                size: 22,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(reward.title, style: AppText.titleSm),
                const SizedBox(height: 2),
                Text(reward.description, style: AppText.caption),
                const SizedBox(height: 4),
                Text(
                  '${reward.pointsCost} pts',
                  style: AppText.ui(
                    12,
                    600,
                    color: affordable ? AppColors.plum700 : AppColors.inkFaint,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          busy
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Material(
                  color: affordable ? AppColors.plum700 : AppColors.plum100,
                  borderRadius: BorderRadius.circular(AppRadii.sm),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(AppRadii.sm),
                    onTap: affordable ? onRedeem : null,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 9,
                      ),
                      child: Text(
                        tr('rewards.redeem', context.appLang),
                        style: AppText.ui(
                          12.5,
                          600,
                          color: affordable ? Colors.white : AppColors.plum700,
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
