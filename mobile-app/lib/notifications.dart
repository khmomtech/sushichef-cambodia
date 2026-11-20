import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// System notifications for order status changes.
///
/// Scope, stated plainly: these fire while the app process is alive — the feed
/// is a socket the app holds open. A notification for a *closed* app needs a
/// server push channel (FCM/APNs) and a device token, which does not exist yet.
class AppNotifications {
  AppNotifications._();

  static final _plugin = FlutterLocalNotificationsPlugin();
  static bool _ready = false;

  static const _channelId = 'order_status';
  static const _channelName = 'Order updates';
  static const _channelDescription =
      'Kitchen and delivery status for your order';

  /// Safe to call repeatedly; does the setup once.
  static Future<void> init() async {
    if (_ready || !Platform.isAndroid && !Platform.isIOS) return;
    try {
      // Monochrome glyph from tool/make_app_icon.dart: the launcher icon is
      // colour and would render as a white blob in the status bar.
      const android = AndroidInitializationSettings('ic_notification');
      const darwin = DarwinInitializationSettings(
        requestAlertPermission: true,
        requestBadgePermission: true,
        requestSoundPermission: true,
      );
      await _plugin.initialize(
        settings: const InitializationSettings(android: android, iOS: darwin),
      );
      // Create the channel now so a server push that references it cannot land
      // in a default-importance channel (or be dropped) before the first local
      // notification creates it.
      if (Platform.isAndroid) {
        await _plugin
            .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin
            >()
            ?.createNotificationChannel(
              const AndroidNotificationChannel(
                _channelId,
                _channelName,
                description: _channelDescription,
                importance: Importance.high,
              ),
            );
      }
      _ready = true;
    } catch (error) {
      // A device that refuses notifications must not break ordering.
      debugPrint('notification init failed: $error');
    }
  }

  /// Asks the OS for permission (Android 13+ requires an explicit grant).
  static Future<void> requestPermission() async {
    await init();
    if (!_ready) return;
    try {
      if (Platform.isAndroid) {
        await _plugin
            .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin
            >()
            ?.requestNotificationsPermission();
      } else if (Platform.isIOS) {
        await _plugin
            .resolvePlatformSpecificImplementation<
              IOSFlutterLocalNotificationsPlugin
            >()
            ?.requestPermissions(alert: true, badge: true, sound: true);
      }
    } catch (error) {
      debugPrint('notification permission failed: $error');
    }
  }

  static Future<void> show({
    required String title,
    required String body,
    required int id,
  }) async {
    await init();
    if (!_ready) return;
    try {
      const details = NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          channelDescription: _channelDescription,
          importance: Importance.high,
          priority: Priority.high,
        ),
        iOS: DarwinNotificationDetails(),
      );
      await _plugin.show(
        id: id,
        title: title,
        body: body,
        notificationDetails: details,
      );
    } catch (error) {
      debugPrint('notification show failed: $error');
    }
  }
}
