import 'dart:async';

import '../api.dart';

/// A Telegram sign-in attempt that did not end in a session.
class TelegramSignInException implements Exception {
  TelegramSignInException(this.code, this.message);

  /// 'expired' | 'cancelled' | 'unavailable'
  final String code;
  final String message;

  @override
  String toString() => 'TelegramSignInException($code): $message';
}

/// Drives one "Continue with Telegram" attempt: ask the API for a nonce, hand
/// the deep link to the platform, then poll until the bot has recorded the press.
///
/// The polling is the only real UI logic, so it lives here with injectable
/// dependencies: a widget test can drive a whole attempt in milliseconds without
/// a network, an emulator or a Telegram account.
class TelegramSignIn {
  TelegramSignIn({
    Future<TelegramChallenge> Function()? start,
    Future<AuthResult?> Function(String nonce)? poll,
    Future<void> Function(Duration)? delay,
    DateTime Function()? now,
    this.timeout = const Duration(seconds: 90),
    this.interval = const Duration(seconds: 2),
  }) : _start = start ?? Api.instance.telegramStart,
       _poll = poll ?? Api.instance.telegramPoll,
       _delay = delay ?? Future<void>.delayed,
       _now = now ?? DateTime.now;

  final Future<TelegramChallenge> Function() _start;
  final Future<AuthResult?> Function(String nonce) _poll;
  final Future<void> Function(Duration) _delay;
  final DateTime Function() _now;
  final Duration timeout;
  final Duration interval;

  /// Checked between polls, so "Cancel" on the waiting sheet stops the loop
  /// instead of leaving a request in flight after the sheet is gone.
  bool Function()? cancelled;

  /// First step: get the link. Separated so the screen can show the "waiting for
  /// Telegram" sheet between this call and the polling.
  Future<TelegramChallenge> begin() async {
    try {
      return await _start();
    } on ApiException catch (error) {
      throw TelegramSignInException(
        'unavailable',
        error.code == 'too_many_requests'
            ? 'Too many attempts. Please wait a few minutes and try again.'
            : 'Telegram sign-in is unavailable right now. Please try again later.',
      );
    }
  }

  /// Second step: poll until the customer presses Start, or give up.
  Future<AuthResult> waitForCompletion(String nonce) async {
    final deadline = _now().add(timeout);
    while (_now().isBefore(deadline)) {
      await _delay(interval);
      if (cancelled?.call() ?? false) {
        throw TelegramSignInException('cancelled', 'Sign-in cancelled.');
      }
      try {
        final result = await _poll(nonce);
        if (result != null) return result;
      } on ApiException catch (error) {
        switch (error.code) {
          case 'nonce_expired':
            throw TelegramSignInException(
              'expired',
              'That link expired. Tap “Continue with Telegram” to get a new one.',
            );
          case 'nonce_used':
            throw TelegramSignInException(
              'expired',
              'That link was already used. Tap “Continue with Telegram” again.',
            );
          case 'invalid_nonce':
            throw TelegramSignInException(
              'expired',
              'That link is not valid. Tap “Continue with Telegram” again.',
            );
          // A transient network blip must not abandon a sign-in the customer is
          // still completing inside Telegram.
          default:
            continue;
        }
      }
    }
    throw TelegramSignInException(
      'expired',
      'We did not hear from Telegram. Open Telegram, then tap '
          '“Continue with Telegram” again.',
    );
  }
}
