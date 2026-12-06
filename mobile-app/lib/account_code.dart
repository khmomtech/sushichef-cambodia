import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'api.dart';
import 'screens/profile_sheets.dart';
import 'theme.dart';
import 'widgets.dart';

/// Staff lookup at the counter.
///
/// This used to draw a 32-bar barcode derived from the account id: decorative,
/// and unscannable — a cashier with a reader would get nothing. What staff
/// actually need is the customer's number, so the QR now carries it and is a
/// real, scannable value. No phone yet means no code, and the sheet says so.
///
/// Lives here rather than inside `AccountScreen` because the Home header shows
/// the same code in a QR button; two copies of the sheet would drift.
Future<void> showAccountCodeSheet(BuildContext context, AppUser user) async {
  if (!user.hasPhone) {
    await showPhoneSheet(context);
    return;
  }

  final phone = user.phone!;
  // A bottom sheet, not an AlertDialog: the dialog route rendered a scrim with
  // no content on web ("Unexpected null value" while laying out its content),
  // and the sheets used elsewhere in the app are proven in this build.
  await showModalBottomSheet<void>(
    context: context,
    backgroundColor: AppColors.paper,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadii.lg)),
    ),
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Align(
              alignment: Alignment.centerLeft,
              child: Text('YOUR ACCOUNT CODE', style: AppText.displayMd),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(AppRadii.sm),
                border: Border.all(color: AppColors.line),
              ),
              child: QrImageView(
                data: phone,
                size: 148,
                gapless: true,
                backgroundColor: Colors.white,
                // Without this a screen reader announces "qr code".
                semanticsLabel: 'Account code for $phone',
                eyeStyle: const QrEyeStyle(
                  eyeShape: QrEyeShape.square,
                  color: AppColors.ink,
                ),
                dataModuleStyle: const QrDataModuleStyle(
                  dataModuleShape: QrDataModuleShape.square,
                  color: AppColors.ink,
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(phone, style: AppText.ui(16, 600, letterSpacing: 1)),
            const SizedBox(height: 6),
            Text(
              'Show this at the counter so staff can find your account and '
              'apply your balance.',
              style: AppText.caption,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 18),
            PrimaryButton(
              label: 'Done',
              onPressed: () => Navigator.of(sheetContext).pop(),
            ),
          ],
        ),
      ),
    ),
  );
}
