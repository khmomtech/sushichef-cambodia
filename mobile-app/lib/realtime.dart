import 'dart:async';

import 'package:flutter/foundation.dart';

import 'api.dart';

/// The app's single live connection to the order feed.
///
/// Every screen listens to this instead of polling: the server pushes a change
/// and the map below is updated once, so the orders list, the home banner and an
/// open order screen all move together.
class OrderFeed extends ChangeNotifier {
  OrderFeed._();

  static final OrderFeed instance = OrderFeed._();

  final Map<String, OrderModel> _byId = {};
  StreamSubscription<OrderEvent>? _subscription;
  Timer? _retry;
  bool _wanted = false;
  String? _lastType;
  OrderModel? _lastOrder;

  /// True while a stream is open (used by the account screen's status line).
  bool get isLive => _subscription != null;

  String? get lastType => _lastType;
  OrderModel? get lastOrder => _lastOrder;

  /// Newest known state for one order, or null if it has not changed yet.
  OrderModel? latest(String id) => _byId[id];

  /// Bumped on every connect. `start()` runs twice at launch (shell initState,
  /// then when the restored session announces itself) and the API log showed
  /// two `/orders/stream` sockets per launch, 239ms apart — so events could be
  /// delivered twice. Only the current generation is allowed to notify.
  int _generation = 0;

  void start() {
    if (_wanted && _subscription != null) return;
    _wanted = true;
    _connect();
  }

  void stop() {
    _wanted = false;
    _generation++;
    _retry?.cancel();
    _retry = null;
    _subscription?.cancel();
    _subscription = null;
    _byId.clear();
    _lastType = null;
    _lastOrder = null;
  }

  void _connect() {
    if (!_wanted) return;
    // No token yet — the session is still restoring, or the user signed out.
    // Wait quietly instead of hammering the API with 401s.
    if (Api.instance.token == null) {
      _scheduleReconnect();
      return;
    }
    final generation = ++_generation;
    _subscription?.cancel();
    _subscription = Api.instance.orderEvents().listen(
      (event) {
        if (generation != _generation) return;
        _byId[event.order.id] = event.order;
        _lastType = event.type;
        _lastOrder = event.order;
        notifyListeners();
      },
      // A dropped stream (server restart, wifi blip) must not leave the app
      // silently stale, so reconnect rather than surfacing an error.
      onError: (_) {
        if (generation == _generation) _scheduleReconnect();
      },
      onDone: () {
        if (generation == _generation) _scheduleReconnect();
      },
      cancelOnError: true,
    );
  }

  void _scheduleReconnect() {
    _subscription?.cancel();
    _subscription = null;
    if (!_wanted) return;
    _retry?.cancel();
    _retry = Timer(const Duration(seconds: 3), _connect);
  }
}
