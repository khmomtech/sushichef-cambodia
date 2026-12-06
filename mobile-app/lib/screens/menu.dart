import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../i18n.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'item_detail.dart';

class MenuScreen extends StatefulWidget {
  const MenuScreen({super.key, required this.onOpenCart});

  final VoidCallback onOpenCart;

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen> {
  String? _categorySlug;
  String _query = '';
  Future<MenuResponse>? _future;
  Timer? _debounce;
  final _searchController = TextEditingController();
  bool _booted = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_booted) return;
    _booted = true;
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  void _load() {
    setState(() {
      _future = Api.instance.menu(category: _categorySlug, q: _query);
    });
  }

  void _onQueryChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 280), () {
      _query = value;
      _load();
    });
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const BrandBar(page: 'menu'),
              Text(app.t('menu.title'), style: AppText.displayXl),
              const SizedBox(height: 12),
              Container(
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(AppRadii.md),
                  border: Border.all(color: AppColors.line),
                ),
                child: Row(
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(left: 12),
                      child: BrandIcon('search', size: 20),
                    ),
                    Expanded(
                      child: TextField(
                        controller: _searchController,
                        onChanged: _onQueryChanged,
                        style: AppText.ui(14.5, 400),
                        decoration: InputDecoration(
                          hintText: app.t('menu.searchHint'),
                          hintStyle: AppText.bodySm,
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 15,
                          ),
                        ),
                      ),
                    ),
                    if (_searchController.text.isNotEmpty)
                      IconButton(
                        onPressed: () {
                          _searchController.clear();
                          _query = '';
                          _load();
                        },
                        icon: const Icon(
                          Icons.close,
                          size: 18,
                          color: AppColors.inkMuted,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        SizedBox(
          height: 44,
          child: FutureBuilder<MenuResponse>(
            future: _future,
            builder: (context, snapshot) {
              final categories =
                  snapshot.data?.categories ?? const <CategoryModel>[];
              // A chip cut off mid-word at the screen edge reads as a broken
              // row rather than a horizontal scroller; fading the trailing
              // edge is the affordance.
              return ShaderMask(
                shaderCallback: (rect) => const LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [Colors.white, Colors.white, Colors.transparent],
                  stops: [0, 0.9, 1],
                ).createShader(rect),
                blendMode: BlendMode.dstIn,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  children: [
                    _CategoryChip(
                      label: app.t('menu.all'),
                      selected: _categorySlug == null,
                      onTap: () {
                        _categorySlug = null;
                        _load();
                      },
                    ),
                    for (final category in categories)
                      _CategoryChip(
                        // The API sends both names, so the chip follows the app's
                        // language with no refetch.
                        label: app.place(category.name, category.nameKm),
                        selected: _categorySlug == category.slug,
                        onTap: () {
                          _categorySlug = category.slug;
                          _load();
                        },
                      ),
                  ],
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 6),
        Expanded(
          child: FutureBuilder<MenuResponse>(
            future: _future,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.plum700),
                );
              }
              if (snapshot.hasError) {
                final error = snapshot.error;
                return EmptyState(
                  icon: 'cancel',
                  title: 'Menu unavailable',
                  message: error is ApiException
                      ? error.message
                      : 'Check that the API is running.',
                  action: OutlineButton(
                    label: 'Try again',
                    onPressed: _load,
                    expand: false,
                  ),
                );
              }

              final items = snapshot.data?.items ?? const <MenuItemModel>[];
              if (items.isEmpty) {
                final searching = _query.trim().isNotEmpty;
                return EmptyState(
                  icon: 'search',
                  title: searching ? 'Nothing matched' : 'Nothing here yet',
                  message: searching
                      ? 'Try another search or category.'
                      : 'This category has no dishes on the menu right now.',
                  action: OutlineButton(
                    label: 'Clear filters',
                    onPressed: () {
                      _searchController.clear();
                      _query = '';
                      _categorySlug = null;
                      _load();
                    },
                    expand: false,
                  ),
                );
              }

              return RefreshIndicator(
                onRefresh: () async => _load(),
                color: AppColors.plum700,
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
                  itemCount: items.length + 1,
                  separatorBuilder: (_, index) => index == 0
                      ? const SizedBox.shrink()
                      : const Divider(color: AppColors.line),
                  itemBuilder: (context, index) {
                    if (index == 0) {
                      return Padding(
                        padding: const EdgeInsets.only(top: 8, bottom: 4),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                'FRESH FAVORITES',
                                style: AppText.displayLg,
                              ),
                            ),
                            Text(
                              '${items.length} dishes',
                              style: AppText.caption,
                            ),
                          ],
                        ),
                      );
                    }
                    final item = items[index - 1];
                    return _MenuRow(
                      item: item,
                      quantity: app.cart.quantityOf(item.id),
                      onAdd: () {
                        app.cart.add(item);
                        showAppSnack(
                          context,
                          fill(app.t('menu.added'), {
                            'name': app.place(item.name, item.nameKm),
                          }),
                        );
                      },
                      onOpen: () => showItemSheet(context, item),
                    );
                  },
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _CategoryChip extends StatelessWidget {
  const _CategoryChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Material(
        color: selected ? AppColors.plum700 : AppColors.surface,
        borderRadius: BorderRadius.circular(999),
        child: InkWell(
          borderRadius: BorderRadius.circular(999),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(999),
              border: Border.all(
                color: selected ? AppColors.plum700 : AppColors.line,
              ),
            ),
            child: Text(
              label,
              style: AppText.ui(
                13.5,
                600,
                color: selected ? Colors.white : AppColors.inkMuted,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow({
    required this.item,
    required this.quantity,
    required this.onAdd,
    required this.onOpen,
  });

  final MenuItemModel item;
  final int quantity;
  final VoidCallback onAdd;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    // Price 0 means the menu publishes no price for this item (Sushi Cake) —
    // it can be viewed but not added to a cart.
    final priced = item.priceCents > 0;

    return InkWell(
      onTap: onOpen,
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          children: [
            DishThumb(imageKey: item.imageKey, imageUrl: item.imageUrl),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(app.place(item.name, item.nameKm), style: AppText.title),
                  const SizedBox(height: 3),
                  Text(
                    item.subtitleIn(app.lang),
                    style: AppText.caption,
                    maxLines: 2,
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      if (priced)
                        Text(formatMoney(item.priceCents), style: AppText.price)
                      else
                        Text(
                          'Ask at counter',
                          style: AppText.ui(13, 600, color: AppColors.inkMuted),
                        ),
                      if (quantity > 0) ...[
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.plum100,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            '$quantity in cart',
                            style: AppText.ui(
                              10.5,
                              600,
                              color: AppColors.plum700,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
            if (priced)
              Material(
                color: AppColors.plum700,
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: onAdd,
                  child: const SizedBox(
                    width: 38,
                    height: 38,
                    child: Center(
                      child: BrandIcon('add', size: 16, color: Colors.white),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
