// Cart/price rules must agree with `backend/src/money.ts` and
// `frontend/src/lib/cartTotals.ts`. These numbers are the same ones the API
// smoke test asserts (backend/scripts/smoke.mjs).

import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/api.dart';
import 'package:sushi_chef/state.dart';

MenuItemModel _item(String id, int priceCents) => MenuItemModel(
  id: id,
  name: id,
  description: '',
  priceCents: priceCents,
  imageKey: 'sushi',
  categorySlug: 'rolls',
  categoryName: 'Rolls',
);

void main() {
  group('cart totals', () {
    test('pickup charges no delivery fee', () {
      final cart = CartController()
        ..add(_item('salmon', 650), quantity: 2)
        ..add(_item('tea', 250));

      final totals = cart.totals;
      expect(totals.subtotalCents, 1550);
      expect(totals.deliveryFeeCents, 0);
      expect(totals.taxCents, 124);
      expect(totals.totalCents, 1674);
    });

    test('delivery adds \$2.00 and 8% tax', () {
      final cart = CartController()..setMode('DELIVERY');
      cart.add(_item('edamame', 400));

      final totals = cart.totals;
      expect(totals.subtotalCents, 400);
      expect(totals.deliveryFeeCents, 200);
      expect(totals.taxCents, 32);
      expect(totals.totalCents, 632);
    });

    test('stepping below one removes the line', () {
      final cart = CartController()..add(_item('salmon', 650));
      expect(cart.itemCount, 1);

      cart.decrement('salmon');
      expect(cart.isEmpty, isTrue);
      expect(cart.totals.totalCents, 0);
    });

    test('points are one per whole dollar', () {
      final cart = CartController()..add(_item('set', 1200));
      // 1200 + 0 fee + 96 tax = 1296 → 12 points
      expect(cart.totals.pointsEarned, 12);
    });
  });

  test('money formatting is always two decimals', () {
    expect(formatMoney(1674), r'$16.74');
    expect(formatMoney(0), r'$0.00');
    expect(formatMoney(50), r'$0.50');
    expect(formatSignedMoney(-1134), r'−$11.34');
  });
}
