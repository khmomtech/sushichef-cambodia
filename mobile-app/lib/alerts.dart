import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// One status change a customer has been told about.
///
/// Kept deliberately small. It is not a message inbox — it is a record of what
/// the live feed said, so tapping a row can reopen the order it refers to.
class OrderAlert {
  OrderAlert({
    required this.code,
    required this.status,
    required this.orderId,
    required this.at,
    this.read = false,
  });

  final String code;
  final String status;

  /// So a row can open its order. Empty for entries written by an older build.
  final String orderId;
  final DateTime at;
  bool read;

  Map<String, dynamic> toJson() => {
    'code': code,
    'status': status,
    'orderId': orderId,
    'at': at.toIso8601String(),
    'read': read,
  };

  static OrderAlert? fromJson(Map<String, dynamic> json) {
    final code = json['code'];
    final status = json['status'];
    final at = DateTime.tryParse('${json['at']}');
    if (code is! String || status is! String || at == null) return null;
    return OrderAlert(
      code: code,
      status: status,
      orderId: json['orderId'] is String ? json['orderId'] as String : '',
      at: at,
      read: json['read'] == true,
    );
  }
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

  /// Enough for a normal order's life plus a few, small enough that the page
  /// never becomes a second orders list.
  static const int limit = 50;

  static const String storageKey = 'sushichef.alerts';

  final List<OrderAlert> _alerts = <OrderAlert>[];

  List<OrderAlert> get alerts => List<OrderAlert>.unmodifiable(_alerts);

  int get unread => _alerts.where((alert) => !alert.read).length;

  bool get isEmpty => _alerts.isEmpty;

  /// Never throws: losing the list is not worth a crash on launch.
  Future<void> restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(storageKey);
      if (raw == null || raw.isEmpty) return;
      final decoded = jsonDecode(raw);
      if (decoded is! List) return;
      _alerts
        ..clear()
        ..addAll(
          decoded
              .whereType<Map<String, dynamic>>()
              .map(OrderAlert.fromJson)
              .whereType<OrderAlert>(),
        );
      notifyListeners();
    } catch (error) {
      debugPrint('alert restore failed: $error');
    }
  }

  /// Records a change. Repeating the newest entry is ignored: the feed can
  /// deliver the same state twice (a reconnect replays the last event) and a
  /// duplicate line in the list looks like a glitch.
  void add(String code, String status, {String orderId = ''}) {
    if (_alerts.isNotEmpty) {
      final newest = _alerts.first;
      if (newest.code == code && newest.status == status) return;
    }
    _alerts.insert(
      0,
      OrderAlert(
        code: code,
        status: status,
        orderId: orderId,
        at: DateTime.now(),
      ),
    );
    if (_alerts.length > limit) {
      _alerts.removeRange(limit, _alerts.length);
    }
    notifyListeners();
    _persist();
  }

  void markAllRead() {
    if (unread == 0) return;
    for (final alert in _alerts) {
      alert.read = true;
    }
    notifyListeners();
    _persist();
  }

  /// Swipe-to-dismiss on a single row.
  void remove(OrderAlert alert) {
    final removed = _alerts.remove(alert);
    if (!removed) return;
    notifyListeners();
    _persist();
  }

  void clear() {
    if (_alerts.isEmpty) return;
    _alerts.clear();
    notifyListeners();
    _persist();
  }

  /// Fire-and-forget: the UI has already moved on, and a failed write only costs
  /// the list on next launch.
  void _persist() {
    final payload = jsonEncode(
      _alerts.map((alert) => alert.toJson()).toList(growable: false),
    );
    SharedPreferences.getInstance()
        .then((prefs) => prefs.setString(storageKey, payload))
        .catchError((Object error) {
          debugPrint('alert persist failed: $error');
          return false;
        });
  }

  /// Groups the list by calendar day, newest first, in the order stored.
  ///
  /// Day boundaries come from the device's timezone, which is why they are cut
  /// with `DateTime(y, m, d)` rather than from a formatted string.
  List<({DateTime day, List<OrderAlert> items})> byDay() {
    final groups = <({DateTime day, List<OrderAlert> items})>[];
    for (final alert in _alerts) {
      final day = DateTime(alert.at.year, alert.at.month, alert.at.day);
      if (groups.isNotEmpty && groups.last.day == day) {
        groups.last.items.add(alert);
      } else {
        groups.add((day: day, items: [alert]));
      }
    }
    return groups;
  }
}
