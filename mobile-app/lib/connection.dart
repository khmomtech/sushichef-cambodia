import 'package:flutter/foundation.dart';

import 'api.dart';

/// "Is the kitchen reachable right now?"
///
/// Probed on a tab switch and when the app returns to the foreground — never on a
/// timer. A background poll would spend battery purely to keep a banner honest,
/// and the case that actually matters (a customer moving around after the API
/// went away) is covered by navigation.
///
/// Known limit, on purpose: a warm app that sits on one tab keeps showing what
/// it already loaded, with no staleness hint, until something is tapped or the
/// app is resumed. Pull-to-refresh is the manual escape hatch on Home.
class ConnectionMonitor extends ValueNotifier<bool> {
  ConnectionMonitor._() : super(false);

  static final ConnectionMonitor instance = ConnectionMonitor._();

  bool _probing = false;

  /// True when the last probe failed. `ValueNotifier` only notifies on change,
  /// so repeated failures do not rebuild the shell.
  Future<bool> probe() async {
    if (_probing) return !value;
    _probing = true;
    try {
      await Api.instance.ping();
      value = false;
      return true;
    } on ApiException {
      value = true;
      return false;
    } finally {
      _probing = false;
    }
  }
}
