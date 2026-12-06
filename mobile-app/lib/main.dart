import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'api.dart';
import 'alerts.dart';
import 'i18n.dart';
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
  final _locale = LocaleController();
  late final AppState _state = AppState(
    session: _session,
    cart: _cart,
    locale: _locale,
  );

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    // Fire-and-forget: a refused notification permission must never block the
    // catalogue or the session restore.
    AppNotifications.requestPermission();
    // Before the first frame's text settles, so a Khmer customer does not watch
    // the app flip from English on launch.
    await _locale.load();
    // The Updates page is meant to survive a restart; the write happens on every
    // change, so this only has to read once at launch.
    await AlertFeed.instance.restore();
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
      child: ListenableBuilder(
        listenable: _locale,
        // `shell` rides in as the child so a language switch rebuilds the
        // MaterialApp around the same RootShell instance — otherwise the tab,
        // the scroll position and any open sheet would reset on every switch.
        child: const RootShell(),
        builder: (context, shell) => MaterialApp(
          title: 'Sushi Chef',
          debugShowCheckedModeBanner: false,
          theme: buildAppTheme(),
          locale: Locale(_locale.lang.code),
          supportedLocales: const [Locale('en'), Locale('km')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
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
          home: shell ?? const RootShell(),
        ),
      ),
    );
  }
}
