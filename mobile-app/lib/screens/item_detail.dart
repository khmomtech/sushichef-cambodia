import 'package:flutter/material.dart';

import '../api.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

/// Product sheet shown when a dish is tapped. Brown's equivalent is the
/// item detail that carries the size / sweetness options — here it carries
/// quantity plus a free-text kitchen note.
Future<void> showItemSheet(BuildContext context, MenuItemModel item) {
  final app = AppScope.of(context);
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _ItemSheet(item: item, app: app),
  );
}

class _ItemSheet extends StatefulWidget {
  const _ItemSheet({required this.item, required this.app});

  final MenuItemModel item;
  final AppState app;

  @override
  State<_ItemSheet> createState() => _ItemSheetState();
}

class _ItemSheetState extends State<_ItemSheet> {
  int _quantity = 1;
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final total = item.priceCents * _quantity;

    return Container(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadii.xl)),
      ),
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 10,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 42,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppColors.line,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DishThumb(
                    imageKey: item.imageKey,
                    imageUrl: item.imageUrl,
                    size: 104,
                    radius: AppRadii.lg,
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.categoryName.toUpperCase(),
                          style: AppText.eyebrow.copyWith(
                            color: AppColors.plum700,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          AppText.upper(item.name),
                          style: AppText.displayMd,
                        ),
                        const SizedBox(height: 6),
                        Text(item.subtitle, style: AppText.bodySm),
                        const SizedBox(height: 10),
                        item.priceCents > 0
                            ? Text(
                                formatMoney(item.priceCents),
                                style: AppText.price.copyWith(
                                  color: AppColors.plum700,
                                ),
                              )
                            : Text(
                                'Ask at the counter',
                                style: AppText.ui(
                                  13.5,
                                  600,
                                  color: AppColors.inkMuted,
                                ),
                              ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              Text('Anything for the kitchen?', style: AppText.label),
              const SizedBox(height: 8),
              TextField(
                controller: _note,
                maxLength: 200,
                style: AppText.ui(14.5, 400),
                decoration: InputDecoration(
                  counterText: '',
                  hintText: 'No wasabi, extra ginger…',
                  hintStyle: AppText.bodySm,
                  filled: true,
                  fillColor: AppColors.plum50,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 14,
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(AppRadii.md),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              if (item.priceCents > 0)
                Row(
                  children: [
                    QtyStepper(
                      quantity: _quantity,
                      onMinus: () => setState(
                        () => _quantity = (_quantity - 1).clamp(1, 20),
                      ),
                      onPlus: () => setState(
                        () => _quantity = (_quantity + 1).clamp(1, 20),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: PrimaryButton(
                        label: 'Add · ${formatMoney(total)}',
                        onPressed: () {
                          widget.app.cart.add(
                            item,
                            quantity: _quantity,
                            note: _note.text,
                          );
                          Navigator.of(context).pop();
                          showAppSnack(context, '${item.name} added to cart');
                        },
                      ),
                    ),
                  ],
                )
              else
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.plum50,
                    borderRadius: BorderRadius.circular(AppRadii.md),
                    border: Border.all(color: AppColors.plum100),
                  ),
                  child: Text(
                    'No price is published for this item — order it at the counter.',
                    style: AppText.bodySm,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
