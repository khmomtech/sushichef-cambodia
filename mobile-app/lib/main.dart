import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'notifications.dart';
import 'push.dart';
import 'screens/shell.dart';
import 'state.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // The shell, the cart bar and the item sheet are all laid out for a phone in
  // portrait; rotated, the app letterboxes with black bars down both sides.
  await SystemChrome.setPreferredOrientations(const [
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  // Without google-services.json or a valid config this throws; the app must
  // still run, so a Firebase failure only disables push.
  try {
    await Firebase.initializeApp();
  } catch (error) {
    debugPrint('firebase init failed: $error');
  }
  runApp(const SushiChefApp());
}

class SushiChefApp extends StatefulWidget {
  const SushiChefApp({super.key});

  @override
  State<SushiChefApp> createState() => _SushiChefAppState();
}

class _SushiChefAppState extends State<SushiChefApp> {
  final _session = SessionController();
  final _cart = CartController();
  late final AppState _state = AppState(session: _session, cart: _cart);

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    // Fire-and-forget: a refused notification permission must never block the
    // catalogue or the session restore.
    AppNotifications.requestPermission();
    await _session.restore();
    await Push.start();
    try {
      _cart.setStores(await Api.instance.stores());
    } on ApiException {
      // Catalogue start-up is best effort — each screen shows its own retry state.
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppScope(
      state: _state,
      child: MaterialApp(
        title: 'Sushi Chef',
        debugShowCheckedModeBanner: false,
        theme: buildAppTheme(),
        // Without this the window keeps the platform defaults: a translucent
        // black status-bar scrim (the grey band across every screen) and a
        // black navigation bar under a cream page.
        builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
          value: const SystemUiOverlayStyle(
            statusBarColor: Colors.transparent,
            statusBarIconBrightness: Brightness.dark,
            statusBarBrightness: Brightness.light,
            systemNavigationBarColor: AppColors.paper,
            systemNavigationBarIconBrightness: Brightness.dark,
          ),
          child: child ?? const SizedBox.shrink(),
        ),
        home: const RootShell(),
      ),
    );
  }
}
