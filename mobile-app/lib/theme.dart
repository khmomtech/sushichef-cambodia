import 'package:flutter/material.dart';

/// Sushi Chef design tokens — ported from `frontend/src/styles/theme.css`
/// so the app and the website stay in step.
class AppColors {
  static const plum900 = Color(0xFF52203E);
  static const plum700 = Color(0xFF7A345E);
  static const plum500 = Color(0xFF8E4062);
  static const plum100 = Color(0xFFF7E9EF);
  static const plum50 = Color(0xFFF8F1F5);

  // SUSHI_CHEF_BRANDING.md v1.0 supporting palette.
  static const pink = Color(0xFFD9A3BE); // Secondary — Sakura Pink
  static const rice = Color(0xFFFAFAFA); // Neutral Light — Rice White

  // Home follows the BROWN reference: warm paper behind the header, and type in
  // a near-black brown rather than pure ink, with a muted taupe for the
  // membership line above it.
  static const homeCream = Color(0xFFF5ECE0);
  static const inkWarm = Color(0xFF241C16);
  static const inkTaupe = Color(0xFF8B7E71);

  static const cream = Color(0xFFFBF7F2);
  static const surface = Color(0xFFFFFFFF);
  // --ed-paper / --ed-soft from `editorial.css`: the site is a white page with
  // near-white bands, not the warm cream of the old Brown-style app.
  static const paper = Color(0xFFFFFFFF);
  static const band = Color(0xFFFAFAFC);
  static const ink = Color(0xFF111111);
  static const inkMuted = Color(0xFF595563);
  static const inkFaint = Color(0xFF928C99);
  static const line = Color(0xFFE5E7EB);
  static const gold = Color(0xFFD4A22A); // Accent — Wasabi Gold
  static const success = Color(0xFF1F7A4D);
  static const danger = Color(0xFFB3261E);
}

class AppRadii {
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const xl = 24.0;
}

/// Bundled variable fonts need an explicit axis value, otherwise every weight
/// renders at the default instance.
class AppText {
  static const _inter = 'Inter';

  /// Khmer has no glyphs in Inter, so every style names the bundled Noto Sans
  /// Khmer as its fallback. Per-glyph fallback means Latin keeps Inter's
  /// metrics and only the Khmer runs change face — before this the OEM picked
  /// the fallback, which was a serif on the TECNO.
  static const _fallback = <String>['Noto Sans Khmer'];

  static TextStyle ui(
    double size,
    int weight, {
    double height = 1.35,
    Color color = AppColors.ink,
    double letterSpacing = 0,
  }) {
    return TextStyle(
      fontFamily: _inter,
      fontFamilyFallback: _fallback,
      fontSize: size,
      height: height,
      color: color,
      letterSpacing: letterSpacing,
      fontVariations: [FontVariation('wght', weight.toDouble())],
    );
  }

  /// Display type, matching the website.
  ///
  /// The site has no serif anywhere — `--font-primary` is Inter and `.ed-split`
  /// sets `text-transform: uppercase`, `letter-spacing: -0.03em` and a 0.94
  /// line-height. Callers pass the text already upper-cased (Flutter has no
  /// text-transform); `AppText.upper` does it for dynamic strings.
  static TextStyle display(
    double size,
    int weight, {
    double height = 0.98,
    Color color = AppColors.ink,
    double? letterSpacing,
  }) {
    return TextStyle(
      fontFamily: _inter,
      fontFamilyFallback: _fallback,
      fontSize: size,
      height: height,
      color: color,
      letterSpacing: letterSpacing ?? size * -0.03,
      fontVariations: [FontVariation('wght', weight.toDouble())],
    );
  }

  /// Uppercase helper for display text that comes from the API.
  static String upper(String value) => value.toUpperCase();

  /// Eyebrow / overline — uppercase, wide tracking (web: 0.72rem, 700, 0.2em).
  static TextStyle eyebrow = ui(11.5, 700, letterSpacing: 2.3);

  static TextStyle displayHero = display(38, 800, letterSpacing: -1.2);
  static TextStyle displayXl = display(30, 800, height: 1.0);
  static TextStyle displayLg = display(24, 800, height: 1.04);
  static TextStyle displayMd = display(19, 800, height: 1.08);

  static TextStyle title = ui(17, 600, height: 1.25);
  static TextStyle titleSm = ui(15.5, 600, height: 1.3);
  static TextStyle body = ui(
    14.5,
    400,
    height: 1.45,
    color: AppColors.inkMuted,
  );
  static TextStyle bodySm = ui(13, 400, height: 1.4, color: AppColors.inkMuted);
  static TextStyle label = ui(13, 600, height: 1.2);
  static TextStyle caption = ui(
    12,
    500,
    height: 1.3,
    color: AppColors.inkFaint,
  );
  static TextStyle price = ui(16, 600, height: 1.2);
  static TextStyle button = ui(15.5, 600, height: 1.1);
  static TextStyle money = ui(34, 600, height: 1.05, letterSpacing: -0.5);
}

ThemeData buildAppTheme() {
  final base = ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    scaffoldBackgroundColor: AppColors.paper,
    fontFamily: 'Inter',
    // Material widgets (TextFields, dialogs, snackbars) do not go through
    // AppText, so the Khmer face is declared at theme level as well.
    fontFamilyFallback: const ['Noto Sans Khmer'],
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.plum700,
      primary: AppColors.plum700,
      secondary: AppColors.plum500,
      surface: AppColors.surface,
      brightness: Brightness.light,
    ),
  );

  return base.copyWith(
    textTheme: base.textTheme.apply(
      bodyColor: AppColors.ink,
      displayColor: AppColors.ink,
      fontFamily: 'Inter',
      fontFamilyFallback: const ['Noto Sans Khmer'],
    ),
    splashFactory: InkSparkle.splashFactory,
    dividerTheme: const DividerThemeData(
      color: AppColors.line,
      thickness: 1,
      space: 1,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadii.xl)),
      ),
    ),
    // Without this, Material 3 derives the dialog surface from the plum seed
    // and every alert renders pink against white cards.
    dialogTheme: DialogThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadii.lg),
      ),
      titleTextStyle: AppText.title,
      contentTextStyle: AppText.body,
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.ink,
      contentTextStyle: AppText.body.copyWith(color: Colors.white),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadii.md),
      ),
    ),
  );
}
