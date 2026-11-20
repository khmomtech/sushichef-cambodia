import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

/// The two things a brand-new social account does not have: a name and a phone
/// number. Both are skippable — ordering works without either, because the
/// checkout form carries its own contact details.
Future<void> completeProfile(
  BuildContext context, {
  required bool askName,
  required bool askPhone,
}) async {
  final session = AppScope.of(context).session;

  if (askName) {
    final name = await _showTextSheet(
      context,
      title: 'WHAT SHOULD WE CALL YOU?',
      body: 'So the kitchen and your order updates have a name to use.',
      hint: 'Your name',
      initial: session.user?.name ?? '',
      action: 'Save',
      keyboard: TextInputType.name,
    );
    if (name != null && name.trim().isNotEmpty) {
      if (!context.mounted) return;
      await _apply(context, () => session.updateProfile(name: name.trim()));
    }
  }

  if (askPhone && context.mounted) {
    await showPhoneSheet(context);
  }
}

/// "Add a phone number", from the profile or after sign-in.
Future<void> showPhoneSheet(BuildContext context) async {
  final session = AppScope.of(context).session;
  final phone = await _showTextSheet(
    context,
    title: 'ADD YOUR NUMBER',
    body:
        'We give it to the driver and the kitchen so nobody has to guess. '
        'You can order without it.',
    hint: '012 345 678',
    initial: session.user?.phone ?? '',
    action: 'Save number',
    keyboard: TextInputType.phone,
    skipLabel: 'Not now',
  );
  if (phone == null || phone.trim().isEmpty) return;
  if (!context.mounted) return;
  await _apply(context, () => session.updateProfile(phone: phone.trim()));
}

Future<void> showNameSheet(BuildContext context) async {
  final session = AppScope.of(context).session;
  final name = await _showTextSheet(
    context,
    title: 'YOUR NAME',
    body: 'Shown on your account and used to greet you.',
    hint: 'Your name',
    initial: session.user?.name ?? '',
    action: 'Save',
    keyboard: TextInputType.name,
  );
  if (name == null) return;
  if (!context.mounted) return;
  await _apply(context, () => session.updateProfile(name: name.trim()));
}

Future<void> _apply(BuildContext context, Future<void> Function() run) async {
  try {
    await run();
    if (!context.mounted) return;
    showAppSnack(context, 'Saved.');
  } on ApiException catch (error) {
    if (!context.mounted) return;
    showAppSnack(context, switch (error.code) {
      'phone_taken' => 'That number is already used by another account.',
      'invalid_phone' => 'Enter a valid Cambodian phone number.',
      _ => error.message,
    });
  }
}

/// One sheet for both prompts: they differ only in copy and keyboard.
Future<String?> _showTextSheet(
  BuildContext context, {
  required String title,
  required String body,
  required String hint,
  required String action,
  required TextInputType keyboard,
  String initial = '',
  String skipLabel = 'Skip',
}) {
  final controller = TextEditingController(text: initial);
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.paper,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadii.lg)),
    ),
    builder: (sheetContext) {
      return Padding(
        // Keep the field above the keyboard.
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          20 + MediaQuery.of(sheetContext).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: AppText.displayMd),
            const SizedBox(height: 6),
            Text(body, style: AppText.bodySm),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              autofocus: true,
              keyboardType: keyboard,
              autofillHints: keyboard == TextInputType.phone
                  ? const [AutofillHints.telephoneNumber]
                  : const [AutofillHints.name],
              textInputAction: TextInputAction.done,
              inputFormatters: keyboard == TextInputType.phone
                  ? [FilteringTextInputFormatter.allow(RegExp(r'[0-9+\s-]'))]
                  : null,
              style: AppText.ui(16, 500),
              decoration: InputDecoration(
                hintText: hint,
                hintStyle: AppText.bodySm,
                filled: true,
                fillColor: AppColors.surface,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 15,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AppRadii.md),
                  borderSide: const BorderSide(color: AppColors.line),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AppRadii.md),
                  borderSide: const BorderSide(
                    color: AppColors.plum700,
                    width: 1.4,
                  ),
                ),
              ),
              onSubmitted: (value) =>
                  Navigator.of(sheetContext).pop(value.trim()),
            ),
            const SizedBox(height: 16),
            PrimaryButton(
              label: action,
              onPressed: () =>
                  Navigator.of(sheetContext).pop(controller.text.trim()),
            ),
            const SizedBox(height: 8),
            Center(
              child: TextAction(
                skipLabel,
                onTap: () => Navigator.of(sheetContext).pop(),
                trailing: null,
              ),
            ),
          ],
        ),
      );
    },
  );
}
