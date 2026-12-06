import 'package:flutter/foundation.dart';

/// One status change a customer has been told about.
///
/// Deliberately tiny: the app has no server-side notification store, so this is
/// a record of what the *live feed* said while the app was open. It is not a
/// history — pull-to-refresh on Orders is still the way to see everything.
class OrderAlert {
  OrderAlert({required this.code, required this.status, required this.at});

  final String code;
  final String status;
  final DateTime at;
  bool read = false;
}

/// The header bell's list.
///
/// Before this existed, a bell sat in the Home header and always answered "no
/// new notifications", which is why it was removed: a stub button is a lie. It
/// is honest now only because every entry here came from a real status change
/// the app actually received.
class AlertFeed extends ChangeNotifier {
  AlertFeed._();

  static final AlertFeed instance = AlertFeed._();

  /// Enough to cover a normal order's life with room to spare, small enough
  /// that the sheet never becomes a second orders list.
  static const int limit = 30;

  final List<OrderAlert> _alerts = <OrderAlert>[];

  List<OrderAlert> get alerts => List<OrderAlert>.unmodifiable(_alerts);

  int get unread => _alerts.where((alert) => !alert.read).length;

  bool get isEmpty => _alerts.isEmpty;

  /// Records a change. Repeating the newest entry is ignored: the feed can
  /// deliver the same state twice (a reconnect replays the last event) and a
  /// duplicate line in the list looks like a glitch.
  void add(String code, String status) {
    if (_alerts.isNotEmpty) {
      final newest = _alerts.first;
      if (newest.code == code && newest.status == status) return;
    }
    _alerts.insert(
      0,
      OrderAlert(code: code, status: status, at: DateTime.now()),
    );
    if (_alerts.length > limit) {
      _alerts.removeRange(limit, _alerts.length);
    }
    notifyListeners();
  }

  void markAllRead() {
    if (unread == 0) return;
    for (final alert in _alerts) {
      alert.read = true;
    }
    notifyListeners();
  }

  void clear() {
    if (_alerts.isEmpty) return;
    _alerts.clear();
    notifyListeners();
  }
}
