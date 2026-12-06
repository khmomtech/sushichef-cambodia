// Builds every launcher-screen asset from the supplied SUSHI CHEF logo.
//
// The source (`../resources/branding/logo-source.jpg`) is a flat JPEG on white:
// the emblem is wine-on-white, but the app needs white-on-plum for the launcher
// (the brand board's own "logo variations" row shows that treatment). This lifts
// the emblem out as an alpha mask and paints it white over Sushi Plum, so the
// strokes stay sharp at 1024px instead of upscaling a thumbnail.
//
// The web favicons and the header emblem come from the same source file via
// `scripts/gen-brand-assets.mjs`; this tool owns the Android/iOS artwork.
//
// Run: dart run tool/make_app_icon.dart

import 'dart:io';
import 'dart:math' as math;

import 'package:image/image.dart' as img;

const brandPlum = 0xFF7A345E; // Sushi Plum, SUSHI_CHEF_BRANDING.md v1.0
const size = 1024;

void main() {
  final source = File('../resources/branding/logo-source.jpg');
  final logo = img.decodeJpg(source.readAsBytesSync());
  if (logo == null) {
    stderr.writeln('could not decode ${source.path}');
    exit(1);
  }

  final box = _emblemBounds(logo);
  stdout.writeln('emblem bounds: $box');

  final emblem = img.copyCrop(
    logo,
    x: box.left,
    y: box.top,
    width: box.width,
    height: box.height,
  );

  Directory('assets/branding').createSync(recursive: true);
  _writeEmblemSource(emblem);
  _writeFullIcon(emblem);
  _writeAdaptiveForeground(emblem);
  _writeNotificationIcon(emblem);
  _writeSplashLogo(emblem);
}

/// The in-app emblem (`BrandEmblem`): a tight, transparent, wine-coloured copy
/// of the circle, so tiles and headers do not re-crop the full lockup.
void _writeEmblemSource(img.Image emblem) {
  const side = 700;
  final out = img.Image(width: side, height: side, numChannels: 4);
  img.fill(out, color: img.ColorRgba8(0, 0, 0, 0));

  final scaled = img.copyResize(
    emblem,
    width: side,
    height: side,
    interpolation: img.Interpolation.cubic,
  );
  _paintMask(out, scaled, 0, 0, opaqueWhite: true, ink: 0x7A345E);
  File('assets/branding/logo-emblem.png').writeAsBytesSync(img.encodePng(out));
  stdout.writeln('wrote assets/branding/logo-emblem.png ($side x $side)');
}

/// Launch-screen logo: the emblem alone on transparency, drawn at its natural
/// pixel size from `drawable-nodpi`, so every density sees the same artwork.
void _writeSplashLogo(img.Image emblem) {
  const side = 512;
  final out = img.Image(width: side, height: side, numChannels: 4);
  img.fill(out, color: img.ColorRgba8(0, 0, 0, 0));

  final scaled = img.copyResize(
    emblem,
    width: side,
    height: side,
    interpolation: img.Interpolation.cubic,
  );
  _paintMask(out, scaled, 0, 0, opaqueWhite: true);
  final file = File('android/app/src/main/res/drawable-nodpi/splash_logo.png');
  file.parent.createSync(recursive: true);
  file.writeAsBytesSync(img.encodePng(out));
  stdout.writeln('wrote ${file.path} ($side x $side)');
}

/// Android draws status-bar icons as a silhouette from the alpha channel, so a
/// coloured launcher icon shows up as a white blob. This is the emblem alone on
/// transparency, filling more of the canvas than the adaptive foreground.
void _writeNotificationIcon(img.Image emblem) {
  const side = 512;
  final out = img.Image(width: side, height: side, numChannels: 4);
  img.fill(out, color: img.ColorRgba8(0, 0, 0, 0));

  final target = (side * 0.9).round();
  final offset = (side - target) ~/ 2;
  final scaled = img.copyResize(
    emblem,
    width: target,
    height: target,
    interpolation: img.Interpolation.cubic,
  );
  _paintMask(out, scaled, offset, offset, opaqueWhite: true);
  final file = File('android/app/src/main/res/drawable/ic_notification.png');
  file.parent.createSync(recursive: true);
  file.writeAsBytesSync(img.encodePng(out));
  stdout.writeln('wrote ${file.path} ($side x $side)');
}

/// Finds the drawn emblem: the only ink above the wordmark.
///
/// Matching "anything not white" would swallow the black `SUSHI CHEF` and the
/// wine `Japanese Restaurant` lines underneath, and the crop would then include
/// sliced text. Restricting the search to the top 79% and to wine pixels keeps
/// the box on the circle.
({int left, int top, int width, int height}) _emblemBounds(img.Image logo) {
  final searchHeight = (logo.height * 0.79).round();

  var left = logo.width, top = searchHeight, right = 0, bottom = 0;
  for (var y = 0; y < searchHeight; y++) {
    for (var x = 0; x < logo.width; x++) {
      final p = logo.getPixel(x, y);
      final isWine = (p.r - p.g) > 35 && (p.b - p.g) > 20;
      if (isWine) {
        left = math.min(left, x);
        top = math.min(top, y);
        right = math.max(right, x + 1);
        bottom = math.max(bottom, y + 1);
      }
    }
  }
  if (right <= left || bottom <= top) {
    stderr.writeln('no emblem found');
    exit(1);
  }
  // Square it around the centre so the circular emblem is not distorted.
  final side = math.max(right - left, bottom - top);
  final cx = (left + right) ~/ 2;
  final cy = (top + bottom) ~/ 2;
  return (
    left: (cx - side ~/ 2).clamp(0, logo.width - side),
    top: (cy - side ~/ 2).clamp(0, logo.height - side),
    width: side,
    height: side,
  );
}

/// White emblem on Sushi Plum, filling the square.
void _writeFullIcon(img.Image emblem) {
  final out = img.Image(width: size, height: size);
  img.fill(
    out,
    color: img.ColorRgb8(
      (brandPlum >> 16) & 0xFF,
      (brandPlum >> 8) & 0xFF,
      brandPlum & 0xFF,
    ),
  );

  // Inset slightly so the circular mark is not flush with the edge.
  final inset = (size * 0.08).round();
  final target = size - inset * 2;
  final scaled = img.copyResize(
    emblem,
    width: target,
    height: target,
    interpolation: img.Interpolation.cubic,
  );
  _paintMask(out, scaled, inset, inset);
  File('assets/branding/app_icon.png').writeAsBytesSync(img.encodePng(out));
  stdout.writeln('wrote assets/branding/app_icon.png ($size x $size)');
}

/// Transparent 1024px canvas with the emblem inside Android's adaptive-icon
/// safe zone (66% of the canvas), so nothing is clipped by round masks.
void _writeAdaptiveForeground(img.Image emblem) {
  final out = img.Image(width: size, height: size, numChannels: 4);
  img.fill(out, color: img.ColorRgba8(0, 0, 0, 0));

  final target = (size * 0.58).round();
  final offset = (size - target) ~/ 2;
  final scaled = img.copyResize(
    emblem,
    width: target,
    height: target,
    interpolation: img.Interpolation.cubic,
  );
  _paintMask(out, scaled, offset, offset, opaqueWhite: true);
  File(
    'assets/branding/app_icon_foreground.png',
  ).writeAsBytesSync(img.encodePng(out));
  stdout.writeln(
    'wrote assets/branding/app_icon_foreground.png ($size x $size)',
  );
}

/// Paints [src] into [dest] at (dx, dy), turning "how dark the source pixel is"
/// into alpha. White paper becomes transparent; purple strokes become paint.
void _paintMask(
  img.Image dest,
  img.Image src,
  int dx,
  int dy, {
  bool opaqueWhite = false,
  int ink = 0xFFFFFF,
}) {
  for (var y = 0; y < src.height; y++) {
    for (var x = 0; x < src.width; x++) {
      final s = src.getPixel(x, y);
      final luma = (0.299 * s.r + 0.587 * s.g + 0.114 * s.b) / 255.0;
      // Remap so faint anti-aliasing does not turn into grey haze.
      final mask = ((1.0 - luma - 0.15) / 0.55).clamp(0.0, 1.0);
      if (mask <= 0) continue;

      final tx = dx + x;
      final ty = dy + y;
      if (tx >= dest.width || ty >= dest.height) continue;

      if (opaqueWhite) {
        dest.setPixelRgba(
          tx,
          ty,
          (ink >> 16) & 0xFF,
          (ink >> 8) & 0xFF,
          ink & 0xFF,
          (mask * 255).round(),
        );
      } else {
        final base = dest.getPixel(tx, ty);
        dest.setPixelRgba(
          tx,
          ty,
          (base.r + (255 - base.r) * mask).round(),
          (base.g + (255 - base.g) * mask).round(),
          (base.b + (255 - base.b) * mask).round(),
          255,
        );
      }
    }
  }
}
