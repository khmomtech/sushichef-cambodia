import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../auth/telegram.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'profile_sheets.dart';

/// Sign in, and therefore create an account.
///
/// Two ways in, on purpose: a phone number (works for everybody, needs a code)
/// and Telegram (one tap, no code). The provider row is built from `/health`, so
/// a build without Telegram credentials shows no Telegram button at all rather
/// than a button that fails after the tap.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController();
  final _code = TextEditingController();

  AuthAvailability _available = AuthAvailability.none;
  bool _availabilityLoaded = false;
  bool _sent = false;
  bool _busy = false;
  bool _waitingForTelegram = false;
  bool _cancelRequested = false;
  String? _devCode;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_loadAvailability());
  }

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _loadAvailability() async {
    final health = await Api.instance.serverHealth();
    if (!mounted) return;
    setState(() {
      _available = health.auth;
      _availabilityLoaded = true;
    });
  }

  Future<void> _sendCode() async {
    final session = AppScope.of(context).session;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final challenge = await session.requestOtp(_phone.text.trim());
      if (!mounted) return;
      setState(() {
        _sent = true;
        _devCode = challenge.devCode;
        if (challenge.devCode != null) _code.text = challenge.devCode!;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = _phoneError(error, context.appLang));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verify() async {
    final session = AppScope.of(context).session;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await session.verifyOtp(
        _phone.text.trim(),
        _code.text.trim(),
      );
      if (!mounted) return;
      // A brand-new phone account has no name either; without this Home greets
      // every new customer with "Hello, there."
      await _finish(result);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = _codeError(error, context.appLang));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _continueWithTelegram() async {
    final session = AppScope.of(context).session;
    setState(() {
      _busy = true;
      _error = null;
      _cancelRequested = false;
    });

    final flow = TelegramSignIn()..cancelled = () => _cancelRequested;
    try {
      final challenge = await flow.begin();
      final opened = await _openTelegram(challenge);
      if (!opened) {
        if (!mounted) return;
        setState(() {
          _error = tr('login.errTelegram', context.appLang);
        });
        return;
      }
      if (!mounted) return;
      setState(() => _waitingForTelegram = true);

      final result = await flow.waitForCompletion(challenge.nonce);
      await session.adopt(result);
      if (!mounted) return;
      setState(() => _waitingForTelegram = false);
      await _finish(result);
    } on TelegramSignInException catch (error) {
      if (!mounted) return;
      setState(() {
        _waitingForTelegram = false;
        // Cancelling is not an error worth a red line.
        _error = error.code == 'cancelled' ? null : error.message;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Deep link first (opens the app), web link as the fallback for a device
  /// without Telegram installed or a desktop build.
  Future<bool> _openTelegram(TelegramChallenge challenge) async {
    for (final link in [challenge.deepLink, challenge.webLink]) {
      try {
        final launched = await launchUrl(
          Uri.parse(link),
          mode: LaunchMode.externalApplication,
        );
        if (launched) return true;
      } on PlatformException {
        // No handler for tg:// (or no browser for https). Try the next link.
        continue;
      }
    }
    return false;
  }

  /// Profile completion after a first sign-in, then close the screen.
  Future<void> _finish([AuthResult? result]) async {
    final session = AppScope.of(context).session;
    if (result != null && (result.needsProfile || result.needsPhone)) {
      await completeProfile(
        context,
        askName: result.needsProfile,
        askPhone: result.needsPhone,
      );
    }
    if (!mounted) return;
    if (!session.isSignedIn) return;
    Navigator.of(context).pop();
  }

  String _phoneError(ApiException error, Lang lang) => switch (error.code) {
    'invalid_phone' => tr('login.errInvalidPhone', lang),
    'too_many_requests' => tr('login.errTooManyRequests', lang),
    // Only point at Telegram when this deployment actually offers it.
    'otp_unavailable' =>
      _available.telegram
          ? tr('login.errOtpUseTelegram', lang)
          : tr('login.errOtpUnavailable', lang),
    _ => error.message,
  };

  String _codeError(ApiException error, Lang lang) => switch (error.code) {
    'invalid_code' => tr('login.errInvalidCode', lang),
    'too_many_attempts' => tr('login.errTooManyAttempts', lang),
    _ => error.message,
  };

  @override
  Widget build(BuildContext context) {
    final showProviders = _available.telegram;
    return Scaffold(
      backgroundColor: AppColors.paper,
      appBar: AppBar(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(
          tr('account.signIn', context.appLang),
          style: AppText.title,
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppColors.ink),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          const BrandWordmark(),
          const SizedBox(height: 20),
          Text(
            AppText.upper(
              _sent
                  ? tr('login.enterCode', context.appLang)
                  : tr('login.whatNumber', context.appLang),
            ),
            style: AppText.displayXl,
          ),
          const SizedBox(height: 8),
          Text(
            _sent
                ? fill(tr('login.codeSent', context.appLang), {
                    'phone': _phone.text.trim(),
                  })
                : tr('login.phonePitch', context.appLang),
            style: AppText.body,
          ),
          const SizedBox(height: 22),
          Text(tr('cart.phone', context.appLang), style: AppText.label),
          const SizedBox(height: 6),
          Semantics(
            label: tr('cart.phone', context.appLang),
            child: TextField(
              controller: _phone,
              enabled: !_sent && !_busy,
              keyboardType: TextInputType.phone,
              autofillHints: const [AutofillHints.telephoneNumber],
              textInputAction: TextInputAction.next,
              style: AppText.ui(15, 500),
              decoration: _inputDecoration('012 345 678'),
            ),
          ),
          if (_sent) ...[
            const SizedBox(height: 16),
            Text(tr('login.code', context.appLang), style: AppText.label),
            const SizedBox(height: 6),
            Semantics(
              label: tr('login.codeField', context.appLang),
              child: TextField(
                controller: _code,
                keyboardType: TextInputType.number,
                maxLength: 6,
                // Lets iOS/Android offer the code straight from the notification.
                autofillHints: const [AutofillHints.oneTimeCode],
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _busy ? null : _verify(),
                style: AppText.ui(18, 600, letterSpacing: 6),
                decoration: _inputDecoration(
                  '123456',
                ).copyWith(counterText: ''),
              ),
            ),
            if (_devCode != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  tr('login.devMode', context.appLang),
                  style: AppText.caption,
                ),
              ),
          ],
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(
                _error!,
                style: AppText.ui(13, 500, color: AppColors.danger),
              ),
            ),
          const SizedBox(height: 22),
          PrimaryButton(
            label: _sent
                ? tr('login.verify', context.appLang)
                : tr('login.sendCode', context.appLang),
            loading: _busy && !_waitingForTelegram,
            onPressed: _busy ? null : (_sent ? _verify : _sendCode),
          ),
          if (_sent) ...[
            const SizedBox(height: 10),
            Center(
              child: TextAction(
                tr('login.differentNumber', context.appLang),
                onTap: () {
                  setState(() {
                    _sent = false;
                    _code.clear();
                    _error = null;
                  });
                },
                trailing: null,
              ),
            ),
          ],
          if (showProviders) ...[
            const SizedBox(height: 26),
            _Divider(label: tr('login.or', context.appLang)),
            const SizedBox(height: 18),
            _ProviderButton(
              label: tr('login.withTelegram', context.appLang),
              busy: _waitingForTelegram,
              onPressed: _busy ? null : _continueWithTelegram,
            ),
          ],
          if (_waitingForTelegram) ...[
            const SizedBox(height: 14),
            Row(
              children: [
                SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.plum700,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    tr('login.telegramWaiting', context.appLang),
                    style: AppText.caption,
                  ),
                ),
                TextAction(
                  tr('login.cancel', context.appLang),
                  onTap: () => setState(() => _cancelRequested = true),
                  trailing: null,
                ),
              ],
            ),
          ],
          // Only when nothing else explained the problem — otherwise the screen
          // says the same thing twice, in two different words.
          if (_availabilityLoaded && !_available.any && _error == null) ...[
            const SizedBox(height: 20),
            Text(
              tr('login.unavailable', context.appLang),
              style: AppText.caption,
            ),
          ],
        ],
      ),
    );
  }

  InputDecoration _inputDecoration(String hint) {
    return InputDecoration(
      hintText: hint,
      hintStyle: AppText.bodySm,
      filled: true,
      fillColor: AppColors.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadii.md),
        borderSide: const BorderSide(color: AppColors.line),
      ),
      disabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadii.md),
        borderSide: const BorderSide(color: AppColors.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadii.md),
        borderSide: const BorderSide(color: AppColors.plum700, width: 1.4),
      ),
    );
  }
}

class _ProviderButton extends StatelessWidget {
  const _ProviderButton({
    required this.label,
    required this.onPressed,
    this.busy = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    return SizedBox(
      height: 52,
      child: OutlinedButton(
        onPressed: onPressed,
        style: OutlinedButton.styleFrom(
          backgroundColor: AppColors.surface,
          side: BorderSide(color: enabled ? AppColors.line : AppColors.line),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadii.md),
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (busy) ...[
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AppColors.plum700,
                ),
              ),
              const SizedBox(width: 10),
            ],
            Text(
              label,
              style: AppText.ui(
                15,
                600,
                color: enabled ? AppColors.ink : AppColors.inkMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Divider extends StatelessWidget {
  const _Divider({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Expanded(child: Divider(color: AppColors.line, height: 1)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Text(label, style: AppText.caption),
        ),
        const Expanded(child: Divider(color: AppColors.line, height: 1)),
      ],
    );
  }
}
