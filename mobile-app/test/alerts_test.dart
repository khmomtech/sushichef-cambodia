import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/alerts.dart';

/// The header bell is only allowed to exist because everything it shows came
/// from a real status change, so the feed's rules are worth pinning.
void main() {
  setUp(() => AlertFeed.instance.clear());

  test('a new alert is unread and counted', () {
    AlertFeed.instance.add('SC-1', 'PREPARING');
    expect(AlertFeed.instance.unread, 1);
    expect(AlertFeed.instance.alerts.single.code, 'SC-1');
    expect(AlertFeed.instance.alerts.single.read, isFalse);
  });

  test('the newest alert comes first', () {
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.add('SC-2', 'READY');
    expect(AlertFeed.instance.alerts.first.code, 'SC-2');
  });

  test('repeating the newest entry does not duplicate it', () {
    // A reconnect replays the last event; a duplicate line reads as a glitch.
    AlertFeed.instance.add('SC-1', 'READY');
    AlertFeed.instance.add('SC-1', 'READY');
    expect(AlertFeed.instance.alerts, hasLength(1));
  });

  test('the same status on a different order is still recorded', () {
    AlertFeed.instance.add('SC-1', 'READY');
    AlertFeed.instance.add('SC-2', 'READY');
    expect(AlertFeed.instance.alerts, hasLength(2));
  });

  test('marking read clears the badge without losing the list', () {
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.add('SC-1', 'READY');
    AlertFeed.instance.markAllRead();
    expect(AlertFeed.instance.unread, 0);
    expect(AlertFeed.instance.alerts, hasLength(2));
  });

  test('the list is capped so it cannot become a second orders list', () {
    for (var i = 0; i < AlertFeed.limit + 5; i++) {
      AlertFeed.instance.add('SC-$i', 'PREPARING');
    }
    expect(AlertFeed.instance.alerts, hasLength(AlertFeed.limit));
    // The cap drops the oldest, not the newest.
    expect(AlertFeed.instance.alerts.first.code, 'SC-${AlertFeed.limit + 4}');
  });

  test('listeners are notified once per recorded change', () {
    var calls = 0;
    void listener() => calls++;
    AlertFeed.instance.addListener(listener);
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.markAllRead();
    AlertFeed.instance.removeListener(listener);
    expect(calls, 2, reason: 'the duplicate add must not notify');
  });

  test('day grouping keeps one group for one day and preserves order', () {
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.add('SC-1', 'READY');
    final groups = AlertFeed.instance.byDay();
    expect(groups, hasLength(1));
    expect(groups.single.items, hasLength(2));
    // Newest first inside the group, matching the stored order.
    expect(groups.single.items.first.status, 'READY');
  });

  test('removing one row leaves the others alone', () {
    AlertFeed.instance.add('SC-1', 'PREPARING');
    AlertFeed.instance.add('SC-2', 'READY');
    AlertFeed.instance.remove(AlertFeed.instance.alerts.last);
    expect(AlertFeed.instance.alerts, hasLength(1));
    expect(AlertFeed.instance.alerts.single.code, 'SC-2');
  });

  test('an alert keeps the order id so a row can open its order', () {
    AlertFeed.instance.add('SC-9', 'READY', orderId: 'ord_123');
    expect(AlertFeed.instance.alerts.single.orderId, 'ord_123');
  });
}
