import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'theme.dart';

/// Seasonal page art — the app half of the website's admin-managed decoration
/// layer (`GET /api/page-art`).
///
/// The web draws a floating overlay in the page corners; on a 360dp screen that
/// overlay lands on the text column (measured at 390px wide, which is why the
/// web hides it below 600px). The app therefore only uses two placements:
/// `logo` (a small mark beside the wordmark) and `footer` (a mark in the
/// account footer). Both are inert decoration and must disappear together when
/// the user turns decorations off.
class PageArt {
  const PageArt({
    required this.id,
    required this.motif,
    required this.placements,
    required this.intensity,
  });

  factory PageArt.fromJson(Map<String, dynamic> json) => PageArt(
    id: json['id'] as String? ?? '',
    motif: json['motif'] as String? ?? 'sparkle',
    placements: ((json['placements'] as List<dynamic>?) ?? const [])
        .map((e) => e.toString())
        .toSet(),
    intensity: json['intensity'] as String? ?? 'subtle',
  );

  final String id;
  final String motif;
  final Set<String> placements;
  final String intensity;

  /// Opacity for a 26–40px mark. The overlay values on the web are much lower
  /// because they cover a whole corner; a small mark needs more presence.
  double get badgeOpacity => switch (intensity) {
    'bold' => 0.85,
    'medium' => 0.65,
    _ => 0.45,
  };

  double get markOpacity => switch (intensity) {
    'bold' => 0.7,
    'medium' => 0.5,
    _ => 0.35,
  };
}

/// The motifs the app ships artwork for. Keys must match the web's `MotifKey`;
/// `assets/art/<key>.svg` is generated from `Motifs.tsx` by
/// `tool/gen-motifs.mjs`, so an unknown key falls back to `sparkle` exactly as
/// the website does.
const Set<String> kArtMotifs = {
  'sakura',
  'lanterns',
  'fireworks',
  'confetti',
  'gift',
  'sparkle',
  'boat',
  'angkor',
  'monument',
};

class ArtController extends ChangeNotifier {
  ArtController._();

  static final ArtController instance = ArtController._();

  /// Same key as the web (`sushichef.art.hidden`) so a person who hid the
  /// decorations on the site finds them hidden in the app too.
  static const _hiddenKey = 'sushichef.art.hidden';
  static const _ttl = Duration(seconds: 60);

  final Map<String, List<PageArt>> _cache = {};
  final Map<String, DateTime> _fetchedAt = {};
  final Set<String> _inFlight = {};

  bool _hidden = false;
  bool _loaded = false;

  bool get hidden => _hidden;

  Future<void> load() async {
    if (_loaded) return;
    _loaded = true;
    final prefs = await SharedPreferences.getInstance();
    _hidden = prefs.getBool(_hiddenKey) ?? false;
    notifyListeners();
  }

  Future<void> setHidden(bool value) async {
    if (_hidden == value) return;
    _hidden = value;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_hiddenKey, value);
  }

  /// Cached art for one page. Never throws: decorations are optional, and a
  /// failed fetch must not take the screen down with it.
  Future<List<PageArt>> forPage(String page) async {
    final fresh =
        _fetchedAt[page] != null &&
        DateTime.now().difference(_fetchedAt[page]!) < _ttl;
    if (_cache.containsKey(page) && fresh) return _cache[page]!;
    // One request per page even when three widgets ask in the same frame.
    if (_inFlight.contains(page)) return _cache[page] ?? const [];
    _inFlight.add(page);
    try {
      final rows = (await Api.instance.pageArt(
        page,
      )).map(PageArt.fromJson).toList(growable: false);
      _cache[page] = rows;
      _fetchedAt[page] = DateTime.now();
      notifyListeners();
      return rows;
    } on ApiException {
      return _cache[page] ?? const [];
    } finally {
      _inFlight.remove(page);
    }
  }

  /// The first live event that carries [placement], or null.
  PageArt? itemFor(List<PageArt> art, String placement) {
    for (final item in art) {
      if (item.placements.contains(placement)) return item;
    }
    return null;
  }

  /// Rows already fetched for [page] — empty until the first response lands.
  List<PageArt> cached(String page) => _cache[page] ?? const [];
}

/// A single placed mark — `logo` or `footer` — for one page.
///
/// Self-fetching on purpose: there are two placements on two different screens,
/// and a shared ancestor would have to plumb a builder through the whole tree.
/// Both instances listen to the same [ArtController], so the decorations switch
/// removes every mark in one tap.
class PageArtMark extends StatefulWidget {
  const PageArtMark({
    super.key,
    required this.page,
    required this.placement,
    this.size = 26,
  });

  final String page;
  final String placement;
  final double size;

  @override
  State<PageArtMark> createState() => _PageArtMarkState();
}

class _PageArtMarkState extends State<PageArtMark> {
  @override
  void initState() {
    super.initState();
    ArtController.instance.addListener(_onChange);
    unawaited(ArtController.instance.load());
    unawaited(ArtController.instance.forPage(widget.page));
  }

  @override
  void didUpdateWidget(covariant PageArtMark oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.page != widget.page) {
      unawaited(ArtController.instance.forPage(widget.page));
    }
  }

  @override
  void dispose() {
    ArtController.instance.removeListener(_onChange);
    super.dispose();
  }

  void _onChange() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final controller = ArtController.instance;
    // Read the resolved row out of the controller's cache on every build.
    // Keeping it in widget state meant a mark created while a request was in
    // flight computed null once and stayed blank after the response arrived.
    final item = controller.itemFor(
      controller.cached(widget.page),
      widget.placement,
    );
    // The switch is checked here, not only where the widget is added: a mark
    // that ignores "decorations off" is exactly the bug the website shipped.
    if (controller.hidden || item == null) return const SizedBox.shrink();
    return ArtMotif(
      motif: item.motif,
      size: widget.size,
      opacity: widget.placement == 'footer'
          ? item.markOpacity
          : item.badgeOpacity,
    );
  }
}

/// One motif, drawn from the generated SVG and tinted to the brand plum.
class ArtMotif extends StatelessWidget {
  const ArtMotif({
    super.key,
    required this.motif,
    this.size = 26,
    this.opacity = 0.45,
  });

  final String motif;
  final double size;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    final key = kArtMotifs.contains(motif) ? motif : 'sparkle';
    return ExcludeSemantics(
      child: Opacity(
        opacity: opacity,
        child: SvgPicture.asset(
          'assets/art/$key.svg',
          width: size,
          height: size,
          colorFilter: const ColorFilter.mode(
            AppColors.plum700,
            BlendMode.srcIn,
          ),
        ),
      ),
    );
  }
}
