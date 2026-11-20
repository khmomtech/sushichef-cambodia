import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'api.dart';

/// Firebase Cloud Messaging registration.
///
/// This is what makes a status change reach a **closed** app: the SSE feed only
/// works while the process (and its socket) is alive.
class Push {
  Push._();

  static bool _listening = false;

  /// Wires listeners once, asks for permission, and uploads the current token.
  static Future<void> start() async {
    if (!_supported) return;
    try {
      if (!_listening) {
        _listening = true;
        FirebaseMessaging.instance.onTokenRefresh.listen(_upload);
        // A foreground push needs no banner: the SSE feed already shows the
        // snack and the local notification. This handler exists so the console
        // log proves delivery while testing.
        FirebaseMessaging.onMessage.listen((message) {
          debugPrint('push received in foreground: ${message.messageId}');
        });
      }
      await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      await registerCurrentToken();
    } catch (error) {
      debugPrint('push start failed: $error');
    }
  }

  /// Call after sign-in: the server only accepts a token for a known user.
  static Future<void> registerCurrentToken() async {
    if (!_supported || Api.instance.token == null) return;
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) await _upload(token);
    } catch (error) {
      debugPrint('push token failed: $error');
    }
  }

  static Future<void> _upload(String token) async {
    if (Api.instance.token == null) return;
    try {
      await Api.instance.registerDevice(token, platform: _platform);
    } on ApiException catch (error) {
      debugPrint('push registration failed: ${error.code ?? error.message}');
    }
  }

  static bool get _supported =>
      !kIsWeb && (Platform.isAndroid || Platform.isIOS);

  static String get _platform => Platform.isIOS ? 'ios' : 'android';
}
