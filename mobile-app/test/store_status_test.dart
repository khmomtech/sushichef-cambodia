// The store status line is what stops a customer filling a cart at 02:00, so it
// is worth a guard independent of the widget tree. Mirrors the fields returned
// by GET /api/stores (see backend/src/hours.ts).

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/api.dart';

Map<String, dynamic> _json({
  bool isOpen = true,
  bool acceptingOrders = true,
  String? hours = '11:00–22:00 · last order 21:30',
}) => {
  'id': 'bkk1',
  'name': 'BKK1',
  'city': 'Phnom Penh',
  'address': '#39, St 352',
  'isDefault': true,
  'hours': hours,
  'isOpen': isOpen,
  'acceptingOrders': acceptingOrders,
  'opensAt': '11:00',
  'closesAt': '22:00',
  'lastOrderAt': '21:30',
};

void main() {
  group('store status', () {
    test('an open branch shows its usual hours', () {
      final store = StoreModel.fromJson(_json());
      expect(store.acceptingOrders, isTrue);
      expect(store.statusLine, '11:00–22:00 · last order 21:30');
    });

    test('a closed branch says when it opens', () {
      final store = StoreModel.fromJson(
        _json(isOpen: false, acceptingOrders: false),
      );
      expect(store.statusLine, 'Closed · opens 11:00');
    });

    test('past the last order the branch is open but not selling', () {
      final store = StoreModel.fromJson(_json(acceptingOrders: false));
      expect(store.isOpen, isTrue);
      expect(store.statusLine, contains('Last order was 21:30'));
    });

    test('a response without the new fields stays usable', () {
      // An older server must not blank the screen or claim the branch is shut.
      final store = StoreModel.fromJson({
        'id': 'bkk1',
        'name': 'BKK1',
        'city': 'Phnom Penh',
        'address': '#39, St 352',
        'isDefault': true,
      });
      expect(store.acceptingOrders, isTrue);
      expect(store.isOpen, isTrue);
    });
  });

  group('idempotency key', () {
    test('is long enough to satisfy the API and differs per call', () {
      final a = newIdempotencyKey();
      final b = newIdempotencyKey();
      expect(a.length, greaterThanOrEqualTo(8));
      expect(a.length, lessThanOrEqualTo(100));
      expect(a, isNot(b));
    });
  });

  group('staff-only status changes', () {
    // Status moves belong to the kitchen, which drives them from the Telegram bot
    // (see docs/TELEGRAM.md). The customer build must not carry a control that
    // advances its own order, not even behind a build flag.
    test('the shipped code has no self-advance affordance', () {
      final offenders = <String>[];
      for (final entity in Directory('lib').listSync(recursive: true)) {
        if (entity is! File || !entity.path.endsWith('.dart')) continue;
        for (final line in entity.readAsLinesSync()) {
          final code = line.split('//').first; // ignore explanatory comments
          if (code.contains('Advance kitchen step') ||
              code.contains('advanceOrder')) {
            offenders.add('${entity.path}: ${line.trim()}');
          }
        }
      }
      expect(
        offenders,
        isEmpty,
        reason: 'Customer builds must not move orders: $offenders',
      );
    });
  });

  group('status labels', () {
    test('cover every status the API can return', () {
      for (final status in [
        'CONFIRMED',
        'PREPARING',
        'READY',
        'DELIVERING',
        'COMPLETED',
        'CANCELLED',
      ]) {
        expect(statusLabel(status), isNot(status), reason: status);
      }
    });
  });
}
