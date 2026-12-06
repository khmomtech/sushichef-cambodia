import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../art.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'login.dart';
import 'branches.dart';
import 'profile_sheets.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key, this.onOrdersChanged, this.onOpenRewards});

  final VoidCallback? onOrdersChanged;
  final VoidCallback? onOpenRewards;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  Future<WalletResponse>? _wallet;
  bool _booted = false;
  bool _walletTopUp = false;

  /// True only while the API echoes one-time codes; the guest card's "demo
  /// account" line is a development aid and must not reach a customer.
  bool _devCode = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_booted) return;
    _booted = true;
    _load();
  }

  void _load() {
    final session = AppScope.of(context).session;
    // Capabilities matter to guests as well: the demo hint and the sign-in
    // options both come from `/health`.
    unawaited(_loadCapabilities());
    if (!session.isSignedIn) {
      _wallet = null;
      return;
    }
    setState(() {
      _wallet = Api.instance.wallet();
    });
  }

  Future<void> _signIn() async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const LoginScreen()));
    if (!mounted) return;
    if (AppScope.of(context).session.isSignedIn) {
      _load();
      widget.onOrdersChanged?.call();
    }
  }

  /// Only a deployment with the demo flag on may credit balance with no payment
  /// taken, so the button follows `/health` rather than existing unconditionally.
  Future<void> _loadCapabilities() async {
    final health = await Api.instance.serverHealth();
    if (!mounted) return;
    setState(() {
      _walletTopUp = health.walletTopUp;
      _devCode = health.auth.devCode;
    });
  }

  Future<void> _topUp() async {
    final app = AppScope.of(context);
    final amount = await showModalBottomSheet<int>(
      context: context,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 6),
              child: Text('TOP UP YOUR BALANCE', style: AppText.displayMd),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
              child: Text(
                'Demo top up — no payment is taken.',
                style: AppText.caption,
              ),
            ),
            for (final amount in const [500, 1000, 2000])
              ListTile(
                onTap: () => Navigator.of(sheetContext).pop(amount),
                leading: const BrandIcon('top-up', size: 22),
                title: Text(formatMoney(amount), style: AppText.titleSm),
              ),
            const SizedBox(height: 10),
          ],
        ),
      ),
    );
    if (amount == null) return;

    try {
      final result = await Api.instance.topUp(amount);
      // The money is credited; a failed /me must not swallow the confirmation.
      try {
        await app.session.refresh();
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _wallet = Api.instance.wallet();
      });
      showAppSnack(context, 'Added ${formatMoney(amount)} to your balance.');
      // Keep the returned totals in sync even if /me lags a beat.
      final user = app.session.user;
      if (user != null && user.balanceCents != result.balanceCents) {
        app.session.applyUser(
          AppUser(
            id: user.id,
            phone: user.phone,
            name: user.name,
            email: user.email,
            balanceCents: result.balanceCents,
            points: result.points,
          ),
        );
      }
    } on ApiException catch (error) {
      if (!mounted) return;
      showAppSnack(context, error.message);
    }
  }

  /// Staff lookup at the counter.
  ///
  /// This used to draw a 32-bar barcode derived from the account id: decorative,
  /// and unscannable — a cashier with a reader would get nothing. What staff
  /// actually need is the customer's number, so the QR now carries it and is a
  /// real, scannable value. No phone yet means no code, and the sheet says so.
  Future<void> _showPaymentCode(AppUser user) async {
    if (!user.hasPhone) {
      await showPhoneSheet(context);
      return;
    }

    final phone = user.phone!;
    // A bottom sheet, not an AlertDialog: the dialog route rendered a scrim with
    // no content on web ("Unexpected null value" while laying out its content),
    // and the sheets used elsewhere in the app are proven in this build.
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.paper,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadii.lg)),
      ),
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: Text('YOUR ACCOUNT CODE', style: AppText.displayMd),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(AppRadii.sm),
                  border: Border.all(color: AppColors.line),
                ),
                child: QrImageView(
                  data: phone,
                  size: 148,
                  gapless: true,
                  backgroundColor: Colors.white,
                  // Without this a screen reader announces "qr code".
                  semanticsLabel: 'Account code for $phone',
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
              const SizedBox(height: 12),
              Text(phone, style: AppText.ui(16, 600, letterSpacing: 1)),
              const SizedBox(height: 6),
              Text(
                'Show this at the counter so staff can find your account and '
                'apply your balance.',
                style: AppText.caption,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 18),
              PrimaryButton(
                label: 'Done',
                onPressed: () => Navigator.of(sheetContext).pop(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final session = app.session;

    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        final user = session.user;

        return ListView(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
          children: [
            const BrandBar(page: 'account'),
            Row(
              children: [
                Expanded(
                  child: Text(app.t('account.title'), style: AppText.displayXl),
                ),
                // No settings glyph here: the atlas `settings` mark is a solid
                // silhouette at 22px and it had no tap target, so it read as a
                // broken button. The rows below are the settings.
              ],
            ),
            const SizedBox(height: 14),
            if (user == null) ...[
              _GuestCard(onSignIn: _signIn, showDevHint: _devCode),
              const SizedBox(height: 18),
              // Deliberately before sign-in: a customer who reads only Khmer has
              // to be able to switch *before* meeting an English login screen,
              // otherwise the language list inside _signedIn is unreachable to
              // exactly the person who needs it.
              _SettingsRow(
                icon: 'settings',
                label: app.t('account.language'),
                value: app.lang.label,
                onTap: () => _pickLanguage(context),
              ),
            ] else
              ..._signedIn(user, app),
            const SizedBox(height: 20),
            const _DecorationsSwitch(),
            const SizedBox(height: 26),
            const Center(
              child: PageArtMark(page: 'home', placement: 'footer', size: 40),
            ),
          ],
        );
      },
    );
  }

  List<Widget> _signedIn(AppUser user, AppState app) {
    return [
      // Centred identity, the way BROWN opens its account screen: avatar, name,
      // tier — settings come after. The left-aligned row we had read like a form
      // header rather than a profile.
      Column(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: const BoxDecoration(
              color: AppColors.plum100,
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Text(
              user.displayName.characters.first.toUpperCase(),
              style: AppText.ui(28, 700, color: AppColors.plum700),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            user.displayName,
            textAlign: TextAlign.center,
            style: AppText.displayMd,
          ),
          Text(
            tr('home.member', context.appLang),
            style: AppText.eyebrow.copyWith(
              color: AppColors.plum700,
              // Khmer vowel marks need the headroom; the tight eyebrow clipped
              // them on Home before.
              height: 1.6,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            user.hasPhone
                ? user.phone!
                : tr('account.notAdded', context.appLang),
            style: AppText.caption,
          ),
        ],
      ),
      const SizedBox(height: 18),
      Container(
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
                  'SUSHI CLUB MEMBER',
                  style: AppText.ui(
                    10.5,
                    600,
                    letterSpacing: 1.6,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              tr('rewards.cashBalance', context.appLang),
              style: AppText.ui(
                12.5,
                400,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              formatMoney(user.balanceCents),
              style: AppText.ui(
                40,
                700,
                height: 1.05,
                letterSpacing: -1,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 18),
            Material(
              color: AppColors.gold,
              borderRadius: BorderRadius.circular(999),
              child: InkWell(
                borderRadius: BorderRadius.circular(999),
                onTap: () => _showPaymentCode(user),
                child: Container(
                  height: 48,
                  alignment: Alignment.center,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const BrandIcon('qr-scan', size: 20),
                      const SizedBox(width: 10),
                      Text(
                        tr('account.payCode', context.appLang),
                        style: AppText.ui(14.5, 600, color: AppColors.ink),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                if (_walletTopUp)
                  // TextAction is plum-on-light; on the dark card the link has to
                  // be white or it disappears.
                  InkWell(
                    onTap: _topUp,
                    borderRadius: BorderRadius.circular(AppRadii.sm),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Text(
                        'Top up ›',
                        style: AppText.ui(14, 600, color: Colors.white)
                            .copyWith(
                              decoration: TextDecoration.underline,
                              decorationColor: Colors.white.withValues(
                                alpha: 0.4,
                              ),
                            ),
                      ),
                    ),
                  )
                else
                  // Honest alternative to a button the server would refuse.
                  Text(
                    'Top up at the counter',
                    style: AppText.ui(
                      12.5,
                      400,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                  ),
                const Spacer(),
                Text(
                  '${user.points} points',
                  style: AppText.ui(
                    13,
                    600,
                    color: Colors.white.withValues(alpha: 0.9),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      const SizedBox(height: 14),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(AppRadii.md),
          border: Border.all(color: AppColors.line),
        ),
        child: Row(
          children: [
            const BrandIcon('points', size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${user.points} Sushi Club points',
                    style: AppText.titleSm,
                  ),
                  const SizedBox(height: 2),
                  Text('See what you can redeem', style: AppText.caption),
                ],
              ),
            ),
            TextAction('Rewards', onTap: widget.onOpenRewards),
          ],
        ),
      ),
      const Hairline(vertical: 18),
      SectionHeader(title: tr('account.walletActivity', context.appLang)),
      const SizedBox(height: 6),
      FutureBuilder<WalletResponse>(
        future: _wallet,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.plum700),
              ),
            );
          }
          final transactions =
              snapshot.data?.transactions ?? const <WalletTransaction>[];
          if (transactions.isEmpty) {
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Text(
                tr('account.noActivity', context.appLang),
                style: AppText.bodySm,
              ),
            );
          }
          return Column(
            children: [
              for (final txn in transactions.take(8))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Row(
                    children: [
                      BrandIcon(switch (txn.kind) {
                        'TOPUP' => 'top-up',
                        'PAYMENT' => 'pay',
                        _ => 'transfer',
                      }, size: 20),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(txn.note, style: AppText.ui(13.5, 500)),
                            const SizedBox(height: 2),
                            Text(
                              formatDateTime(txn.createdAt),
                              style: AppText.caption,
                            ),
                          ],
                        ),
                      ),
                      Text(
                        formatSignedMoney(txn.amountCents),
                        style: AppText.ui(
                          13.5,
                          600,
                          color: txn.amountCents < 0
                              ? AppColors.ink
                              : AppColors.success,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          );
        },
      ),
      const Hairline(vertical: 18),
      _SettingsRow(
        icon: 'settings',
        label: tr('account.name', context.appLang),
        value: (user.name?.trim().isNotEmpty ?? false)
            ? user.name!
            : tr('account.notSet', context.appLang),
        onTap: () => showNameSheet(context),
      ),
      _SettingsRow(
        icon: 'add',
        label: tr('cart.phone', context.appLang),
        value: user.hasPhone
            ? user.phone!
            : tr('account.notAdded', context.appLang),
        onTap: () => showPhoneSheet(context),
      ),
      _SettingsRow(
        icon: 'location',
        label: tr('account.savedStore', context.appLang),
        value: app.cart.store == null
            ? tr('account.notSet', context.appLang)
            : '${app.cart.store!.city} · ${app.cart.store!.name}',
      ),
      _SettingsRow(
        icon: 'location',
        label: tr('branches.all', context.appLang),
        value: tr('branches.title', context.appLang),
        onTap: () => Navigator.of(
          context,
        ).push(MaterialPageRoute<void>(builder: (_) => const BranchesScreen())),
      ),
      _SettingsRow(
        icon: 'history',
        label: tr('account.orderHistory', context.appLang),
        value: tr('account.inOrdersTab', context.appLang),
      ),
      _SettingsRow(
        icon: 'settings',
        label: app.t('account.language'),
        value: app.lang.label,
        onTap: () => _pickLanguage(context),
      ),
      // The bot is the support channel that actually exists. A made-up address
      // was worse than no row: the customer would write into nothing.
      _SettingsRow(
        icon: 'help',
        label: tr('account.help', context.appLang),
        value: tr('account.chatTelegram', context.appLang),
        onTap: _openSupport,
      ),
      const SizedBox(height: 18),
      OutlineButton(
        label: tr('account.signOut', context.appLang),
        onPressed: () async {
          await app.session.signOut();
          widget.onOrdersChanged?.call();
          if (!mounted) return;
          _load();
        },
      ),
      const SizedBox(height: 10),
      Center(
        child: TextButton(
          onPressed: () => _confirmDeleteAccount(app),
          child: Text(
            tr('account.delete', context.appLang),
            style: AppText.ui(13.5, 600, color: AppColors.danger),
          ),
        ),
      ),
    ];
  }

  /// The support bot the restaurant actually runs (`@sushichef_ops_bot`).
  /// Opening it beats a mail address nobody reads.
  /// Two labelled rows rather than a toggle.
  ///
  /// Each option is written in its own language ("English" / "ខ្មែរ"), so a
  /// Khmer speaker does not have to read an English label to find Khmer — and
  /// the current choice is shown with a tick, not implied by the button state.
  Future<void> _pickLanguage(BuildContext context) async {
    final app = AppScope.of(context);
    final picked = await showModalBottomSheet<Lang>(
      context: context,
      backgroundColor: AppColors.paper,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 8),
            for (final lang in Lang.values)
              ListTile(
                title: Text(lang.label, style: AppText.ui(15, 600)),
                trailing: lang == app.lang
                    ? const Icon(Icons.check, color: AppColors.plum700)
                    : null,
                onTap: () => Navigator.of(sheetContext).pop(lang),
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
    if (picked != null) await app.locale.setLang(picked);
  }

  Future<void> _openSupport() async {
    final uri = Uri.parse('https://t.me/sushichef_ops_bot');
    try {
      final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (opened || !mounted) return;
    } on PlatformException {
      // No handler for the link on this device; fall through to the hint.
    }
    if (!mounted) return;
    showAppSnack(context, 'Open Telegram and search for “Sushi Chef Ops”.');
  }

  /// Required by the Play Store, and it has to be reachable from inside the app.
  Future<void> _confirmDeleteAccount(AppState app) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('Delete your account?', style: AppText.title),
        content: Text(
          'Your points and balance are closed, and your phone and Telegram are '
          'unlinked. Past orders stay on file for our records. This cannot be '
          'undone.',
          style: AppText.bodySm,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Keep my account'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(
              'Delete',
              style: AppText.ui(14, 600, color: AppColors.danger),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      await app.session.deleteAccount();
      widget.onOrdersChanged?.call();
      if (!mounted) return;
      setState(() {});
    } on ApiException catch (error) {
      if (!mounted) return;
      showAppSnack(context, error.message);
    }
  }
}

class _GuestCard extends StatelessWidget {
  const _GuestCard({required this.onSignIn, this.showDevHint = false});

  final VoidCallback onSignIn;

  /// "Demo account: 012 345 678" — only where codes are echoed back.
  final bool showDevHint;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadii.lg),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // No mark above the title: `membership` is a rounded rectangle in the
          // atlas, so any size renders as an empty purple box.
          Text(app.t('account.signInTitle'), style: AppText.displayMd),
          const SizedBox(height: 6),
          Text(app.t('account.signInBody'), style: AppText.body),
          const SizedBox(height: 18),
          PrimaryButton(label: app.t('account.signIn'), onPressed: onSignIn),
          if (showDevHint) ...[
            const SizedBox(height: 10),
            Text(
              'Demo account: 012 345 678 · the code appears on screen while the API is in development mode.',
              style: AppText.caption,
            ),
          ],
        ],
      ),
    );
  }
}

/// "Seasonal decorations" on/off. One switch for every mark in the app, and it
/// shares its key with the website so the two agree.
class _DecorationsSwitch extends StatefulWidget {
  const _DecorationsSwitch();

  @override
  State<_DecorationsSwitch> createState() => _DecorationsSwitchState();
}

class _DecorationsSwitchState extends State<_DecorationsSwitch> {
  @override
  void initState() {
    super.initState();
    ArtController.instance.addListener(_onChange);
    unawaited(ArtController.instance.load());
  }

  @override
  void dispose() {
    ArtController.instance.removeListener(_onChange);
    super.dispose();
  }

  void _onChange() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final controller = ArtController.instance;
    return Row(
      children: [
        const BrandIcon('gift', size: 20),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                tr('account.decorations', context.appLang),
                style: AppText.ui(14, 500),
              ),
              const SizedBox(height: 2),
              Text(
                tr('account.decorationsHint', context.appLang),
                style: AppText.caption,
              ),
            ],
          ),
        ),
        Switch(
          value: !controller.hidden,
          activeThumbColor: AppColors.plum700,
          onChanged: (on) => unawaited(controller.setHidden(!on)),
        ),
      ],
    );
  }
}

class _SettingsRow extends StatelessWidget {
  const _SettingsRow({
    required this.icon,
    required this.label,
    required this.value,
    this.onTap,
  });

  final String icon;
  final String label;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final row = ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          children: [
            BrandIcon(icon, size: 20),
            const SizedBox(width: 12),
            Expanded(child: Text(label, style: AppText.ui(14, 500))),
            Text(value, style: AppText.caption),
            if (onTap != null) ...[
              const SizedBox(width: 6),
              Text('›', style: AppText.ui(15, 600, color: AppColors.inkMuted)),
            ],
          ],
        ),
      ),
    );
    if (onTap == null) return row;
    return Semantics(
      button: true,
      label: '$label, $value',
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppRadii.sm),
        child: row,
      ),
    );
  }
}

// The sign-in screen lives in `login.dart`: it outgrew this file once it had a
// provider row, a Telegram waiting state and a profile step.
