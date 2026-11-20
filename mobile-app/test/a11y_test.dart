// Accessibility guards for the shared interactive widgets.
//
// These are cheap, but they catch the class of regression that is invisible in a
// screenshot: a tap target shrinking back to the size of its text, or a control
// losing the semantics that tells a screen reader it is a button.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sushi_chef/widgets.dart';

Widget _host(Widget child) => MaterialApp(
  home: Scaffold(body: Center(child: child)),
);

void main() {
  testWidgets('a text link is at least a 48dp tap target', (tester) async {
    await tester.pumpWidget(
      _host(TextAction('Use a different number', onTap: () {})),
    );

    final size = tester.getSize(find.byType(TextAction));
    // The label is ~25px tall; the target used to be exactly that.
    expect(size.height, greaterThanOrEqualTo(48));
  });

  testWidgets('a text link announces itself as a button', (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_host(TextAction('Skip', onTap: () {})));

    final semantics = tester.getSemantics(find.byType(TextAction));
    expect(semantics.label, contains('Skip'));
    expect(semantics.flagsCollection.isButton, isTrue);

    handle.dispose();
  });

  testWidgets('primary and outline buttons meet the target too', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            PrimaryButton(label: 'Send code', onPressed: () {}),
            const SizedBox(height: 8),
            OutlineButton(label: 'Sign out', onPressed: () {}),
          ],
        ),
      ),
    );

    expect(
      tester.getSize(find.byType(PrimaryButton)).height,
      greaterThanOrEqualTo(48),
    );
    expect(
      tester.getSize(find.byType(OutlineButton)).height,
      greaterThanOrEqualTo(48),
    );
  });

  testWidgets('a disabled primary button is still readable and sized', (
    tester,
  ) async {
    // Sign-in disables the button while a request is in flight; a zero-height
    // button there would collapse the form.
    await tester.pumpWidget(_host(const PrimaryButton(label: 'Send code')));

    expect(
      tester.getSize(find.byType(PrimaryButton)).height,
      greaterThanOrEqualTo(48),
    );
    expect(find.text('Send code'), findsOneWidget);
  });
}
