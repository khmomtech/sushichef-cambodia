import 'package:flutter/material.dart';

import '../api.dart';
import '../i18n.dart';
import '../theme.dart';

/// Home's hero banner, built to the website's `cover` template.
///
/// The web hero is the shop's front door: a full-bleed photograph with a plum
/// gradient for contrast, an eyebrow, a headline whose lines the editor chose,
/// a short paragraph and two calls to action. Home used to show the same
/// photograph as a plain rounded card with a caption under it, which read as a
/// stock image rather than an invitation.
///
/// Content comes from `/api/hero-slides` — the same rows the website renders —
/// so a banner edited in the CMS changes both clients instead of only the web.
/// The photograph itself is a bundled asset: the CMS serves paths under
/// `/branding/*`, which the web resolves from its public folder and the app
/// already ships.
class HomeHero extends StatefulWidget {
  const HomeHero({super.key, required this.onOrder, required this.onExplore});

  final VoidCallback onOrder;
  final VoidCallback onExplore;

  @override
  State<HomeHero> createState() => _HomeHeroState();
}

class _HomeHeroState extends State<HomeHero> {
  static const String _photo = 'assets/branding/chefs-table.png';

  late final Future<List<HeroSlideModel>> _slides = Api.instance.heroSlides();
  final _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.appLang;
    return FutureBuilder<List<HeroSlideModel>>(
      future: _slides,
      builder: (context, snapshot) {
        final slides = snapshot.data ?? const <HeroSlideModel>[];
        // A banner is decoration: if the CMS is unreachable, Home still works.
        if (slides.isEmpty) {
          return ClipRRect(
            borderRadius: BorderRadius.circular(AppRadii.lg),
            child: AspectRatio(
              aspectRatio: 1.18,
              child: Image.asset(_photo, fit: BoxFit.cover),
            ),
          );
        }
        return Column(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadii.lg),
              child: SizedBox(
                height: 400,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset(
                      _photo,
                      fit: BoxFit.cover,
                      // The artwork carries its own printed headline ("Made
                      // fresh. Rolled for you.") on the left third. A cover crop
                      // centred on the plate keeps that type out of frame, so our
                      // overlay does not sit on top of someone else's words.
                      alignment: Alignment.centerRight,
                    ),
                    // Two gradients, same idea as the website: sideways for
                    // legibility behind the copy, and a floor fade so the dots
                    // and buttons never sit on bare photograph.
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.centerLeft,
                          end: Alignment.centerRight,
                          colors: [
                            Color(0xF0260834),
                            Color(0xD13A0C50),
                            Color(0x263A0C50),
                          ],
                          stops: [0, 0.42, 0.76],
                        ),
                      ),
                    ),
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.bottomCenter,
                          end: Alignment.topCenter,
                          colors: [Color(0x80260834), Color(0x00260834)],
                          stops: [0, 0.55],
                        ),
                      ),
                    ),
                    // A third wash, top-down: the artwork carries its own printed
                    // headline near the top edge, which otherwise sits directly
                    // behind ours and reads as a printing mistake.
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Color(0xC7260834), Color(0x00260834)],
                          stops: [0, 0.42],
                        ),
                      ),
                    ),
                    PageView.builder(
                      controller: _controller,
                      itemCount: slides.length,
                      onPageChanged: (value) => setState(() => _index = value),
                      itemBuilder: (context, index) => _Slide(
                        slide: slides[index],
                        lang: lang,
                        onOrder: widget.onOrder,
                        onExplore: widget.onExplore,
                      ),
                    ),
                    if (slides.length > 1)
                      Positioned(
                        left: 20,
                        bottom: 16,
                        child: Row(
                          children: [
                            for (var i = 0; i < slides.length; i++)
                              GestureDetector(
                                onTap: () => _controller.animateToPage(
                                  i,
                                  duration: const Duration(milliseconds: 320),
                                  curve: Curves.easeOut,
                                ),
                                child: Container(
                                  width: i == _index ? 18 : 6,
                                  height: 6,
                                  margin: const EdgeInsets.only(right: 6),
                                  decoration: BoxDecoration(
                                    color: i == _index
                                        ? Colors.white
                                        : Colors.white.withValues(alpha: 0.45),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _Slide extends StatelessWidget {
  const _Slide({
    required this.slide,
    required this.lang,
    required this.onOrder,
    required this.onExplore,
  });

  final HeroSlideModel slide;
  final Lang lang;
  final VoidCallback onOrder;
  final VoidCallback onExplore;

  /// CMS text wins; when the Khmer column is empty the app's own translated
  /// wording is used rather than leaving the buttons in English.
  String _label(String english, String? khmer, String fallbackKey) {
    if (lang == Lang.km) {
      final translated = khmer?.trim();
      if (translated != null && translated.isNotEmpty) return translated;
      return tr(fallbackKey, lang);
    }
    return english.trim().isEmpty ? tr(fallbackKey, lang) : english;
  }

  @override
  Widget build(BuildContext context) {
    final eyebrow = localized(
      slide.eyebrow,
      slide.eyebrowKm,
      lang,
    ).toUpperCase();
    final titleLines =
        lang == Lang.km && (slide.titleKm ?? '').trim().isNotEmpty
        ? _lines(slide.titleKm!)
        : slide.titleLines;
    final copy = localized(slide.copy, slide.copyKm, lang);
    return Padding(
      padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          if (eyebrow.isNotEmpty)
            Text(
              eyebrow,
              style: AppText.eyebrow.copyWith(color: const Color(0xCCFFFFFF)),
            ),
          const SizedBox(height: 10),
          for (final line in titleLines)
            Text(
              line.toUpperCase(),
              style: AppText.displayMd.copyWith(
                color: Colors.white,
                height: 0.98,
              ),
            ),
          const SizedBox(height: 12),
          if (copy.isNotEmpty)
            Text(
              copy,
              style: AppText.body.copyWith(color: const Color(0xE6FFFFFF)),
            ),
          const SizedBox(height: 18),
          Row(
            children: [
              Flexible(
                child: _HeroButton(
                  label: _label(
                    slide.primaryLabel,
                    slide.primaryLabelKm,
                    'home.orderNow',
                  ),
                  filled: true,
                  onTap: onOrder,
                ),
              ),
              const SizedBox(width: 10),
              Flexible(
                child: _HeroButton(
                  label: _label(
                    slide.secondaryLabel,
                    slide.secondaryLabelKm,
                    'home.exploreMenu',
                  ),
                  filled: false,
                  onTap: onExplore,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static List<String> _lines(String text) => text
      .split('\n')
      .map((line) => line.trim())
      .where((line) => line.isNotEmpty)
      .toList(growable: false);
}

class _HeroButton extends StatelessWidget {
  const _HeroButton({
    required this.label,
    required this.filled,
    required this.onTap,
  });

  final String label;
  final bool filled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: filled ? AppColors.plum700 : Colors.white.withValues(alpha: 0.14),
      borderRadius: BorderRadius.circular(AppRadii.sm),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadii.sm),
        onTap: onTap,
        child: Container(
          height: 44,
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppRadii.sm),
            border: filled
                ? null
                : Border.all(color: Colors.white.withValues(alpha: 0.7)),
          ),
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppText.ui(13.5, 700, color: Colors.white),
          ),
        ),
      ),
    );
  }
}
