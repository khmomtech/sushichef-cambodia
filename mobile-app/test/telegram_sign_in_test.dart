// The only real logic in "Continue with Telegram" is the polling loop, so it is
// tested here without a network, an emulator or a Telegram account: the clock,
// the request and the poll are all injected.
import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/api.dart';
import 'package:sushi_chef/auth/telegram.dart';

TelegramChallenge _challenge() => const TelegramChallenge(
  nonce: 'nonce-under-test',
  deepLink: 'tg://resolve?domain=sushichef_ops_bot&start=auth_x',
  webLink: 'https://t.me/sushichef_ops_bot?start=auth_x',
);

AuthResult _session() => const AuthResult(
  token: 'jwt',
  user: AppUser(
    id: 'u1',
    phone: null,
    balanceCents: 0,
    points: 0,
    name: 'Nita',
  ),
);

void main() {
  test('polls until the bot has recorded the press', () async {
    var polls = 0;
    final flow = TelegramSignIn(
      start: () async => _challenge(),
      poll: (_) async {
        polls += 1;
        return polls == 3 ? _session() : null;
      },
      delay: (_) async {},
    );

    final result = await flow.waitForCompletion('nonce-under-test');
    expect(result.token, 'jwt');
    expect(polls, 3, reason: 'a pending nonce must not end the sign-in');
  });

  test('gives up when Telegram never answers', () async {
    var clock = DateTime(2026, 11, 9, 12);
    final flow = TelegramSignIn(
      start: () async => _challenge(),
      poll: (_) async => null,
      delay: (_) async => clock = clock.add(const Duration(seconds: 5)),
      now: () => clock,
      timeout: const Duration(seconds: 20),
      interval: const Duration(seconds: 5),
    );

    await expectLater(
      flow.waitForCompletion('nonce-under-test'),
      throwsA(
        isA<TelegramSignInException>().having((e) => e.code, 'code', 'expired'),
      ),
    );
  });

  test('an expired nonce becomes a sentence, not an error code', () async {
    final flow = TelegramSignIn(
      start: () async => _challenge(),
      poll: (_) async => throw ApiException('gone', code: 'nonce_expired'),
      delay: (_) async {},
    );

    await expectLater(
      flow.waitForCompletion('nonce-under-test'),
      throwsA(
        isA<TelegramSignInException>()
            .having((e) => e.code, 'code', 'expired')
            .having((e) => e.message, 'message', contains('expired')),
      ),
    );
  });

  test('cancelling stops the loop instead of leaving it running', () async {
    final flow = TelegramSignIn(
      start: () async => _challenge(),
      poll: (_) async => null,
      delay: (_) async {},
    )..cancelled = () => true;

    await expectLater(
      flow.waitForCompletion('nonce-under-test'),
      throwsA(
        isA<TelegramSignInException>().having(
          (e) => e.code,
          'code',
          'cancelled',
        ),
      ),
    );
  });

  test(
    'a provider that is switched off fails before opening Telegram',
    () async {
      final flow = TelegramSignIn(
        start: () async =>
            throw ApiException('unavailable', code: 'provider_unavailable'),
        poll: (_) async => null,
        delay: (_) async {},
      );

      await expectLater(
        flow.begin(),
        throwsA(
          isA<TelegramSignInException>().having(
            (e) => e.code,
            'code',
            'unavailable',
          ),
        ),
      );
    },
  );
}
