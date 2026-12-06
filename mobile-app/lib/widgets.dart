import 'package:flutter/material.dart';

import 'alerts.dart';
import 'api.dart';
import 'art.dart';
import 'i18n.dart';
import 'theme.dart';

/// Crop rectangles for `assets/branding/icons.png` (1086 × 1448).
/// Source of truth: `frontend/src/components/branding/iconAtlas.ts`.
class IconRegion {
  const IconRegion(this.x, this.y, this.w, this.h);

  final double x;
  final double y;
  final double w;
  final double h;
}

const double _atlasW = 1086;
const double _atlasH = 1448;

const Map<String, IconRegion> brandIconRegions = {
  'home': IconRegion(53, 75, 109, 104),
  'menu': IconRegion(226, 63, 117, 124),
  'orders': IconRegion(410, 66, 95, 118),
  'rewards': IconRegion(581, 65, 98, 120),
  'account': IconRegion(754, 73, 96, 108),
  'pickup': IconRegion(924, 68, 113, 117),
  'delivery': IconRegion(40, 261, 139, 104),
  'dine-in': IconRegion(221, 254, 129, 110),
  'cart': IconRegion(393, 255, 127, 112),
  'customize': IconRegion(572, 264, 116, 94),
  'favorites': IconRegion(743, 265, 117, 99),
  'reorder': IconRegion(915, 253, 127, 122),
  'sushi': IconRegion(30, 443, 151, 97),
  'maki': IconRegion(218, 432, 134, 105),
  'sashimi': IconRegion(380, 433, 148, 111),
  'ramen': IconRegion(561, 427, 133, 124),
  'bento': IconRegion(727, 444, 149, 96),
  'family-set': IconRegion(902, 428, 160, 119),
  'tempura': IconRegion(29, 597, 155, 131),
  'yakitori': IconRegion(224, 602, 122, 120),
  'drinks': IconRegion(405, 599, 94, 127),
  'dessert': IconRegion(558, 606, 130, 116),
  'search': IconRegion(748, 613, 106, 102),
  'filter': IconRegion(922, 619, 119, 96),
  'wallet': IconRegion(46, 784, 126, 109),
  'pay': IconRegion(218, 792, 136, 106),
  'qr-scan': IconRegion(396, 784, 119, 114),
  'top-up': IconRegion(560, 798, 138, 100),
  'transfer': IconRegion(751, 789, 111, 102),
  'receipt': IconRegion(924, 783, 116, 110),
  'points': IconRegion(50, 952, 109, 107),
  'coupon': IconRegion(214, 960, 138, 89),
  'gift': IconRegion(396, 949, 119, 107),
  'membership': IconRegion(562, 964, 134, 83),
  'location': IconRegion(753, 950, 99, 107),
  'notifications': IconRegion(932, 952, 99, 103),
  'help': IconRegion(52, 1113, 110, 98),
  'language': IconRegion(230, 1113, 106, 103),
  'settings': IconRegion(406, 1112, 99, 100),
  'history': IconRegion(569, 1114, 111, 98),
  'add': IconRegion(758, 1120, 89, 86),
  'remove': IconRegion(933, 1154, 96, 19),
  'kitchen': IconRegion(39, 1278, 133, 104),
  'preparing': IconRegion(214, 1276, 137, 105),
  'ready': IconRegion(398, 1274, 113, 107),
  'delivered': IconRegion(558, 1281, 143, 107),
  'success': IconRegion(745, 1278, 114, 112),
  'cancel': IconRegion(924, 1278, 114, 112),
};

/// A single icon cropped out of the shared brand atlas.
///
/// The atlas artwork is maroon line-work with light interiors (the hole in the
/// map pin, the panels of the membership card, the teeth of a gear).
/// `Image.asset(color:)` blends with `srcIn` over every opaque pixel, which
/// painted those interiors the same colour as the strokes — a pin collapsed
/// into a head-and-shoulders silhouette at 20px, and the card glyph into an
/// empty rectangle. [color] therefore tints by **luminance** instead: dark
/// strokes take the brand colour, light interiors stay light.
class BrandIcon extends StatelessWidget {
  const BrandIcon(
    this.name, {
    super.key,
    this.size = 24,
    this.color = AppColors.plum700,
  });

  final String name;
  final double size;
  final Color? color;

  /// Luminance → colour mapping: `out = 255·t + L·(1 − t)` per channel, which
  /// is linear in R/G/B and so expressible as a colour matrix. A white target
  /// (t = 1) degenerates to a flat white silhouette, which is what the filled
  /// buttons want.
  static ColorFilter _tint(Color target) {
    const lr = 0.2126, lg = 0.7152, lb = 0.0722;
    final r = target.r, g = target.g, b = target.b; // 0–1 in Flutter 3.27+
    return ColorFilter.matrix(<double>[
      lr * (1 - r),
      lg * (1 - r),
      lb * (1 - r),
      0,
      255 * r,
      lr * (1 - g),
      lg * (1 - g),
      lb * (1 - g),
      0,
      255 * g,
      lr * (1 - b),
      lg * (1 - b),
      lb * (1 - b),
      0,
      255 * b,
      0,
      0,
      0,
      1,
      0,
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final region = brandIconRegions[name] ?? brandIconRegions['sushi']!;
    final scale = size / region.h;
    final atlasWidth = _atlasW * scale;
    final atlasHeight = _atlasH * scale;
    final artwork = Image.asset(
      'assets/branding/icons.png',
      width: atlasWidth,
      height: atlasHeight,
      fit: BoxFit.fill,
      filterQuality: FilterQuality.high,
    );

    return SizedBox(
      width: region.w * scale,
      height: region.h * scale,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.topLeft,
          minWidth: atlasWidth,
          maxWidth: atlasWidth,
          minHeight: atlasHeight,
          maxHeight: atlasHeight,
          child: Transform.translate(
            offset: Offset(-region.x * scale, -region.y * scale),
            child: color == null
                ? artwork
                : ColorFiltered(colorFilter: _tint(color!), child: artwork),
          ),
        ),
      ),
    );
  }
}

/// The circular fish + chef-hat emblem, cropped out of the identity board.
///
/// Same source and same crop as the website's `.brand-emblem`: the board is
/// 1254×1254 and the emblem sits in its upper-left quadrant, so the image is
/// drawn at 172% of the box and offset −9.6% / −8.2%. Cropping rather than
/// shipping a second file keeps one brand source of truth.
class BrandEmblem extends StatelessWidget {
  const BrandEmblem({super.key, this.size = 26});

  final double size;

  @override
  Widget build(BuildContext context) {
    final image = size * 1.72;
    return SizedBox(
      width: size,
      height: size,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.topLeft,
          minWidth: image,
          maxWidth: image,
          minHeight: image,
          maxHeight: image,
          child: Transform.translate(
            offset: Offset(-size * 0.096, -size * 0.082),
            child: Image.asset(
              'assets/branding/identity-board.png',
              width: image,
              height: image,
              fit: BoxFit.fill,
              filterQuality: FilterQuality.high,
            ),
          ),
        ),
      ),
    );
  }
}

/// Emblem + wordmark, the lockup from the brand board.
class BrandLockup extends StatelessWidget {
  const BrandLockup({super.key, this.compact = false, this.emblemSize});

  final bool compact;
  final double? emblemSize;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        BrandEmblem(size: emblemSize ?? (compact ? 30 : 38)),
        SizedBox(width: compact ? 8 : 10),
        BrandWordmark(compact: compact),
      ],
    );
  }
}

class BrandWordmark extends StatelessWidget {
  const BrandWordmark({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          'SUSHI CHEF',
          style: AppText.ui(
            compact ? 15 : 18,
            700,
            height: 1.1,
            letterSpacing: 1.2,
          ),
        ),
        Text(
          'CAMBODIA',
          style: AppText.ui(
            compact ? 9.5 : 11,
            500,
            height: 1.3,
            letterSpacing: 2.4,
            color: AppColors.inkMuted,
          ),
        ),
      ],
    );
  }
}

/// Compact brand strip: emblem + wordmark on the left, seasonal mark beside it.
///
/// Home carries the full header (greeting, quick actions); the other four tabs
/// opened straight into a page title, so the brand mark disappeared the moment
/// you left Home.
class BrandBar extends StatelessWidget {
  const BrandBar({super.key, required this.page});

  /// Page key for the seasonal art lookup (`menu`, `orders`, …), so the badge
  /// on a tab matches the event the website shows on the same route.
  final String page;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        children: [
          const BrandLockup(compact: true),
          const SizedBox(width: 8),
          PageArtMark(page: page, placement: 'logo', size: 24),
          const Spacer(),
          const NotificationBell(),
        ],
      ),
    );
  }
}

/// Header bell: the live status feed, in the top-right corner.
///
/// Every line it can show came from a real status change the app received, which
/// is the only reason it is allowed to exist — the previous bell here always
/// answered "no new notifications" and was removed as a stub.
class NotificationBell extends StatelessWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    return ListenableBuilder(
      listenable: AlertFeed.instance,
      builder: (context, _) {
        final unread = AlertFeed.instance.unread;
        return IconButton(
          tooltip: tr('alerts.title', lang),
          onPressed: () => showAlertSheet(context),
          icon: Badge(
            isLabelVisible: unread > 0,
            label: Text(unread > 9 ? '9+' : '$unread'),
            backgroundColor: AppColors.danger,
            child: Icon(
              unread > 0
                  ? Icons.notifications_active
                  : Icons.notifications_none,
              color: AppColors.inkMuted,
              size: 22,
            ),
          ),
        );
      },
    );
  }
}

/// Opens the feed. Opening counts as reading — a badge that survives the tap
/// makes the customer close and reopen the sheet to clear it.
Future<void> showAlertSheet(BuildContext context) {
  final alerts = AlertFeed.instance.alerts;
  AlertFeed.instance.markAllRead();
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: AppColors.paper,
    builder: (sheetContext) {
      final lang = sheetContext.appLang;
      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(tr('alerts.title', lang), style: AppText.title),
                  ),
                  if (alerts.isNotEmpty)
                    TextAction(
                      tr('alerts.markRead', lang),
                      onTap: AlertFeed.instance.clear,
                    ),
                ],
              ),
              const SizedBox(height: 6),
              if (alerts.isEmpty) ...[
                Text(tr('alerts.empty', lang), style: AppText.body),
                const SizedBox(height: 4),
                Text(tr('alerts.emptyHint', lang), style: AppText.caption),
                const SizedBox(height: 8),
              ] else
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: alerts.length,
                    separatorBuilder: (_, _) =>
                        const Divider(height: 1, color: AppColors.line),
                    itemBuilder: (_, index) {
                      final alert = alerts[index];
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(top: 2, right: 10),
                              child: Icon(
                                Icons.receipt_long_outlined,
                                size: 18,
                                color: AppColors.plum700,
                              ),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    statusLabel(alert.status, lang),
                                    style: AppText.titleSm,
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${alert.code} · ${_clock(alert.at)}',
                                    style: AppText.caption,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      );
    },
  );
}

/// `14:05`, 24-hour and unpunctuated on purpose: a date is noise in a list the
/// customer just watched fill up.
String _clock(DateTime at) =>
    '${at.hour.toString().padLeft(2, '0')}:${at.minute.toString().padLeft(2, '0')}';

class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.icon,
    this.trailing,
    this.loading = false,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final String? icon;
  final Widget? trailing;
  final bool loading;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    final child = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (loading)
          const SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: Colors.white,
            ),
          )
        else if (icon != null) ...[
          BrandIcon(icon!, size: 22, color: Colors.white),
          const SizedBox(width: 10),
        ],
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppText.button.copyWith(color: Colors.white),
          ),
        ),
        if (trailing != null) ...[const SizedBox(width: 10), trailing!],
      ],
    );

    return Material(
      color: enabled ? AppColors.plum700 : AppColors.plum100,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.md),
        onTap: enabled ? onPressed : null,
        child: Container(
          height: 54,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          alignment: Alignment.center,
          child: DefaultTextStyle.merge(
            style: AppText.button.copyWith(
              color: enabled ? Colors.white : AppColors.plum700,
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

class OutlineButton extends StatelessWidget {
  const OutlineButton({
    super.key,
    required this.label,
    this.onPressed,
    this.icon,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final String? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadii.md),
        side: const BorderSide(color: AppColors.plum700, width: 1.3),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.md),
        onTap: onPressed,
        child: Container(
          height: 54,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          alignment: Alignment.center,
          child: Row(
            mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                BrandIcon(icon!, size: 21),
                const SizedBox(width: 10),
              ],
              Text(
                label,
                style: AppText.button.copyWith(color: AppColors.plum700),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Underlined text action, like Brown's "Choose delivery" / "Top up".
class TextAction extends StatelessWidget {
  const TextAction(this.label, {super.key, this.onTap, this.trailing = '›'});

  final String label;
  final VoidCallback? onTap;
  final String? trailing;

  @override
  Widget build(BuildContext context) {
    // The visual is a 14.5px underlined label (~25px tall). Material asks for a
    // 48dp target, and this is used for "Use a different number", "Cancel" and
    // "Skip" — small text people must hit without aiming.
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppRadii.sm),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  label,
                  style:
                      AppText.ui(
                        14.5,
                        600,
                        height: 1.2,
                        color: AppColors.plum700,
                      ).copyWith(
                        decoration: TextDecoration.underline,
                        decorationColor: AppColors.plum700.withValues(
                          alpha: 0.35,
                        ),
                      ),
                ),
                if (trailing != null) ...[
                  const SizedBox(width: 4),
                  Text(
                    trailing!,
                    style: AppText.ui(15, 600, color: AppColors.plum700),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader({
    super.key,
    required this.title,
    this.eyebrow,
    this.actionLabel,
    this.onAction,
  });

  final String title;

  /// Optional overline above the title — the website's `.ed-band__kicker`.
  final String? eyebrow;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final heading = Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(child: Text(AppText.upper(title), style: AppText.displayLg)),
        if (actionLabel != null)
          InkWell(
            onTap: onAction,
            borderRadius: BorderRadius.circular(AppRadii.sm),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    AppText.upper(actionLabel!),
                    style: AppText.ui(
                      11.5,
                      700,
                      color: AppColors.plum700,
                      letterSpacing: 1.4,
                    ),
                  ),
                  const SizedBox(width: 5),
                  Text(
                    '›',
                    style: AppText.ui(15, 600, color: AppColors.plum700),
                  ),
                ],
              ),
            ),
          ),
      ],
    );

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: eyebrow == null
          ? heading
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppText.upper(eyebrow!),
                  style: AppText.eyebrow.copyWith(color: AppColors.plum700),
                ),
                const SizedBox(height: 5),
                heading,
              ],
            ),
    );
  }
}

class QtyStepper extends StatelessWidget {
  const QtyStepper({
    super.key,
    required this.quantity,
    this.onMinus,
    this.onPlus,
    this.compact = false,
  });

  final int quantity;
  final VoidCallback? onMinus;
  final VoidCallback? onPlus;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final side = compact ? 30.0 : 36.0;
    return Container(
      decoration: BoxDecoration(
        color: AppColors.plum50,
        borderRadius: BorderRadius.circular(side / 2),
        border: Border.all(color: AppColors.plum100),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _stepButton(
            // The atlas 'remove' glyph is a wide dash and renders as a solid
            // pill at this size, so the minus is drawn directly.
            Container(
              width: 12,
              height: 2,
              decoration: BoxDecoration(
                color: onMinus != null ? AppColors.plum700 : AppColors.inkFaint,
                borderRadius: BorderRadius.circular(1),
              ),
            ),
            onMinus,
            side,
          ),
          SizedBox(
            width: compact ? 26 : 32,
            child: Text(
              '$quantity',
              textAlign: TextAlign.center,
              style: AppText.ui(compact ? 14 : 15.5, 600),
            ),
          ),
          _stepButton(const BrandIcon('add', size: 13), onPlus, side),
        ],
      ),
    );
  }

  Widget _stepButton(Widget glyph, VoidCallback? onTap, double side) {
    return InkWell(
      onTap: onTap,
      customBorder: const CircleBorder(),
      child: SizedBox(
        width: side,
        height: side,
        child: Center(child: glyph),
      ),
    );
  }
}

class DishThumb extends StatelessWidget {
  const DishThumb({
    super.key,
    required this.imageKey,
    this.imageUrl,
    this.size = 96,
    this.radius = AppRadii.md,
  });

  final String imageKey;

  /// Server-relative photo path. When null (or the photo fails to load) the
  /// brand glyph is shown instead.
  final String? imageUrl;
  final double size;
  final double radius;

  @override
  Widget build(BuildContext context) {
    // Without a photo the glyph is a watermark, not the subject — full-strength
    // silhouettes next to real photography look like a rendering bug.
    final glyph = Opacity(
      opacity: imageUrl == null ? 0.55 : 1,
      child: BrandIcon(imageKey, size: size * 0.48),
    );

    return Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(radius),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.plum50, Color(0xFFF2E4F8)],
        ),
        border: Border.all(color: AppColors.plum100),
      ),
      alignment: Alignment.center,
      child: imageUrl == null
          ? glyph
          : Image.network(
              '${Api.baseUrl}$imageUrl',
              width: size,
              height: size,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => glyph,
              loadingBuilder: (context, child, progress) {
                if (progress == null) return child;
                return const ColoredBox(color: AppColors.plum50);
              },
            ),
    );
  }
}

class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.status});

  final String status;

  /// Short chip wording, which is deliberately different from the full
  /// `statusLabel` sentence ("Ready" vs "Ready for pickup").
  static String label(String status, Lang lang) {
    final key = 'pill.$status';
    if (!appStrings.containsKey(key)) return status;
    return tr(key, lang);
  }

  @override
  Widget build(BuildContext context) {
    final isDone = status == 'COMPLETED';
    final isCancelled = status == 'CANCELLED';
    final foreground = isCancelled
        ? AppColors.danger
        : isDone
        ? AppColors.success
        : AppColors.plum700;
    final background = isCancelled
        ? AppColors.danger.withValues(alpha: 0.08)
        : isDone
        ? AppColors.success.withValues(alpha: 0.10)
        : AppColors.plum100;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label(status, context.appLang).toUpperCase(),
        style: AppText.ui(10.5, 700, letterSpacing: 0.9, color: foreground),
      ),
    );
  }
}

/// Thin rule used between list rows.
class Hairline extends StatelessWidget {
  const Hairline({super.key, this.vertical = 16});

  final double vertical;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(vertical: vertical),
      child: const Divider(height: 1, color: AppColors.line),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.title,
    required this.message,
    this.icon = 'sushi',
    this.action,
  });

  final String title;
  final String message;
  final String icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
      child: Column(
        children: [
          // A 52px glyph from the brand atlas is a solid silhouette — the
          // tint flattens every internal detail — so it read as a purple blob.
          // Small, inside a soft disc, it reads as an icon again.
          Container(
            width: 64,
            height: 64,
            decoration: const BoxDecoration(
              color: AppColors.plum50,
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: BrandIcon(icon, size: 26),
          ),
          const SizedBox(height: 16),
          Text(
            AppText.upper(title),
            style: AppText.displayMd,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 6),
          Text(message, style: AppText.body, textAlign: TextAlign.center),
          if (action != null) ...[const SizedBox(height: 20), action!],
        ],
      ),
    );
  }
}

void showAppSnack(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}
