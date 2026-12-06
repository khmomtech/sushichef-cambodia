import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/i18n.dart';

/// The English text of a string is the one that was written first, so a Khmer
/// value identical to it is almost certainly a copy-paste that was never
/// translated.
void main() {
  group('appStrings', () {
    test('every key is defined in every language', () {
      expect(appStrings, isNotEmpty);
      for (final entry in appStrings.entries) {
        for (final lang in Lang.values) {
          expect(
            entry.value.containsKey(lang),
            isTrue,
            reason: '“${entry.key}” has no ${lang.code} text',
          );
        }
      }
    });

    test('no value is empty or a placeholder', () {
      for (final entry in appStrings.entries) {
        for (final lang in Lang.values) {
          final text = entry.value[lang]!.trim();
          expect(
            text,
            isNotEmpty,
            reason: '“${entry.key}” is blank in ${lang.code}',
          );
          expect(
            text.toUpperCase(),
            isNot(contains('TODO')),
            reason: '“${entry.key}” still holds a TODO in ${lang.code}',
          );
        }
      }
    });

    test('each key really has two different languages', () {
      for (final entry in appStrings.entries) {
        expect(
          entry.value[Lang.km],
          isNot(entry.value[Lang.en]),
          reason: '“${entry.key}” is the same in Khmer as in English',
        );
      }
    });

    test('the Khmer text is in Khmer script', () {
      // U+1780–U+17FF is the Khmer block. A Khmer value with no character from
      // it means an English string was pasted into the wrong column.
      final khmer = RegExp(r'[\u1780-\u17FF]');
      for (final entry in appStrings.entries) {
        expect(
          khmer.hasMatch(entry.value[Lang.km]!),
          isTrue,
          reason: '“${entry.key}” has no Khmer characters',
        );
      }
    });
  });

  group('localized', () {
    test('shows the Khmer name when there is one', () {
      expect(
        localized('Sashimi Salmon', 'សាស៊ីមីសាល់ម៉ុន', Lang.km),
        'សាស៊ីមីសាល់ម៉ុន',
      );
    });

    test('falls back to English when the Khmer field is missing or blank', () {
      for (final unfinished in <String?>[null, '', '   ']) {
        expect(
          localized('Sashimi Salmon', unfinished, Lang.km),
          'Sashimi Salmon',
          reason: 'a blank Khmer name must not blank the dish',
        );
      }
    });

    test('English is used as-is even when a Khmer name exists', () {
      expect(
        localized('Sashimi Salmon', 'សាស៊ីមីសាល់ម៉ុន', Lang.en),
        'Sashimi Salmon',
      );
    });
  });

  group('tr and fill', () {
    test('picks the language asked for', () {
      expect(tr('nav.menu', Lang.en), 'Menu');
      expect(tr('nav.menu', Lang.km), 'ម៉ឺនុយ');
    });

    test('fill substitutes named placeholders', () {
      expect(
        fill(tr('menu.added', Lang.km), {'name': 'ស៊ូស៊ី'}),
        'បានដាក់ ស៊ូស៊ី ក្នុងកន្ត្រក',
      );
    });

    test('fill leaves a placeholder it was not given', () {
      // Visible in review beats a sentence with a silent hole in it.
      expect(fill('Hello {name}', {}), 'Hello {name}');
    });
  });

  group('Lang', () {
    test('unknown or missing codes fall back to English', () {
      expect(Lang.fromCode(null), Lang.en);
      expect(Lang.fromCode('fr'), Lang.en);
      expect(Lang.fromCode('km'), Lang.km);
    });
  });
}
