# Sushi Chef Cambodia — Branding & UI/UX Redesign

**Role:** Senior UI/UX Designer, Brand Identity Designer, React Frontend Engineer, and QA Engineer.

**Project:** Sushi Chef Cambodia  
**Objective:** Redesign the existing website and online ordering interface into a modern, professional, mobile-first restaurant platform consistent with the Sushi Chef brand identity.

## 1. Primary Instructions

First, inspect the existing repository to understand:

- Frontend framework, dependencies, and architecture
- Existing pages, components, routes, and layouts
- CSS framework and current design tokens
- Existing logo and image assets
- Menu, cart, checkout, and ordering workflows
- API integration and backend dependencies
- Responsive behavior and reusable components

**Do not replace existing business logic or working features.**

Preserve existing API contracts, authentication, ordering calculations, and backend integrations.

Do not assume features exist without repository evidence.

## 2. Brand Identity

Use the provided Sushi Chef logo as the official visual reference.

### Brand Colors

Source of truth: `SUSHI_CHEF_BRANDING.md` v1.0.

| Token | Color | HEX | Usage |
|---|---|---|---|
| Primary | Sushi Plum | `#7A345E` | Logo, CTA buttons, navigation |
| Secondary | Sakura Pink | `#D9A3BE` | Surfaces, highlights, decorative accents |
| Accent | Wasabi Gold | `#D4A22A` | VIP rewards, promotions, premium badges |
| Dark | Ink Black | `#1F1F1F` | Headings, body text |
| Light | Rice White | `#FAFAFA` | Page background |
| Border | Light Gray | `#E5E7EB` | Borders, dividers |

### CSS Design Tokens

```css
:root {
  --brand-primary: #7A345E;      /* Sushi Plum */
  --brand-primary-dark: #5C2445;
  --brand-secondary: #8E4062;    /* mid-plum: white text still passes AA */
  --brand-light: #F7E9EF;        /* plum tint for cards/chips */

  --brand-pink: #D9A3BE;         /* Sakura Pink, surfaces only */
  --brand-gold: #D4A22A;         /* Wasabi Gold */
  --brand-ink: #1F1F1F;
  --brand-rice: #FAFAFA;

  --background: #FFFFFF;
  --surface: #FAFAFC;
  --foreground: #1F1F1F;
  --border: #E5E7EB;

  --primary-hover: #5C2445;
  --primary-foreground: #FFFFFF;

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 24px;
}
```

`--brand-secondary` is deliberately a mid-plum rather than Sakura Pink: it is used as a
white-labelled button fill and as link text, both of which need contrast Sakura Pink cannot give on
white. Sakura Pink is exposed separately as `--brand-pink` for decorative surfaces.

Ensure sufficient contrast and accessible interaction states. Do not use light pink text on white
backgrounds for important information.

## 3. Design Direction

**Style:** Modern Japanese Restaurant + Premium Food Ordering + Clean Cambodian Market UX.

Design principles:

1. Mobile-first and fully responsive.
2. White backgrounds with elegant purple branding.
3. Large, appetizing sushi photography.
4. Modern typography and generous whitespace.
5. Consistent buttons, cards, forms, and icons.
6. Simple navigation and fast checkout.
7. Professional visual hierarchy.
8. Smooth, subtle interactions.
9. Khmer and English typography support.
10. Accessible contrast and readable font sizes.

Avoid:

- Excessive purple backgrounds
- Unnecessary gradients
- Heavy shadows
- Cluttered layouts
- Inconsistent button styles
- Unnecessary animations
- Generic AI-generated food imagery presented as real menu products

## 4. Typography

Recommended fonts:

- English: **Inter** or **Plus Jakarta Sans**
- Khmer: **Noto Sans Khmer**

Use consistent typography:

| Element | Desktop | Mobile |
|---|---|---|
| Hero heading | 48–56px | 32–36px |
| Section heading | 30–36px | 24–28px |
| Card title | 18–20px | 16–18px |
| Body | 16px | 14–16px |
| Button | 16px | 15–16px |

Maintain comfortable line heights and readable Khmer text.

## 5. Pages to Redesign

### 5.1 Homepage

Create a premium restaurant homepage containing:

- Sticky branded navigation
- Logo and language switcher
- Hero section with sushi photography
- Primary CTA: **Order Now**
- Secondary CTA: **Explore Menu**
- Food category navigation
- Popular menu items
- Featured promotions
- Restaurant introduction
- Branch information
- Ordering instructions
- Footer with contact and social links

Use real content from the repository. Mark unavailable content as placeholders.

### 5.2 Menu Page

Features:

- Food category tabs
- Search menu
- Product cards
- Product images
- Prices
- Product details
- Available options
- Add to Cart
- Responsive category navigation
- Loading and empty states

Do not invent menu prices.

### 5.3 Product Details

Include:

- Large food image
- Product name
- Description
- Price
- Available options
- Quantity selector
- Add to Cart CTA
- Clear validation and feedback

### 5.4 Shopping Cart

Include:

- Cart item list
- Quantity controls
- Remove item
- Subtotal
- Discounts where supported
- Delivery fee where supported
- Total
- Continue Shopping
- Proceed to Checkout

Preserve existing pricing calculations.

### 5.5 Checkout

Design a clean, mobile-friendly checkout.

Support existing verified functionality for:

- Customer details
- Phone number
- Delivery or pickup
- Delivery address
- Branch selection
- Payment method
- Order summary
- Order confirmation

Do not invent payment gateways, delivery integrations, or backend endpoints.

### 5.6 Branch Selection

Create a clear branch selection interface using verified branch information.

Include available addresses, operating hours, contact details, and maps only where supported by actual data.

### 5.7 Customer Loyalty

If loyalty functionality exists, redesign it to show:

- Customer profile
- Points balance
- Rewards
- Order history
- Redemption options

If it does not exist, provide a separate proposed design and implementation plan without modifying backend logic.

## 6. Reusable Component System

Create or refactor reusable components:

```text
components/
  branding/
    BrandLogo
    BrandColors
  layout/
    Header
    Footer
    MobileNavigation
  ui/
    Button
    Input
    Select
    Modal
    Badge
    Card
    Skeleton
    EmptyState
  menu/
    CategoryTabs
    MenuCard
    MenuGrid
    ProductDetails
  ordering/
    CartItem
    CartSummary
    CheckoutForm
    OrderConfirmation
  branches/
    BranchCard
    BranchSelector
```

Adapt this structure to the existing project rather than imposing unnecessary architectural changes.

## 7. Mobile-First Requirements

Optimize for:

- 360px mobile
- 390px mobile
- 768px tablet
- 1024px laptop
- 1440px desktop

Requirements:

- No horizontal overflow
- Touch targets at least 44×44px
- Responsive images
- Sticky cart CTA where appropriate
- Accessible mobile navigation
- Easy one-handed ordering
- Readable forms
- Clear error messages

## 8. Branding Applications

Apply consistent branding across:

- Website header and footer
- Menu cards
- Buttons and badges
- Cart and checkout
- Customer account
- Loading and empty states
- Favicon and app icon, if assets are available
- Order confirmation pages

Preserve the original fish-and-chef-hat logo identity. Do not substitute an unrelated sushi icon.

Use an approved high-resolution or vector logo asset where available. Do not upscale low-quality raster assets and present them as genuine vector files.

## 9. Engineering Requirements

- Reuse existing technologies and dependencies.
- Use centralized theme variables.
- Avoid hardcoded colors across components.
- Preserve backend integrations.
- Preserve existing application routes.
- Keep components maintainable.
- Implement proper loading and error states.
- Optimize images and lazy loading.
- Use semantic HTML.
- Support keyboard navigation.
- Follow WCAG 2.2 AA where applicable.
- Avoid adding unnecessary libraries.

## 10. Implementation Workflow

### Phase 1 — Audit

Inspect the repository and produce:

- Existing page inventory
- Component inventory
- Current branding inconsistencies
- UX issues
- Responsive issues
- Proposed changes
- Risk assessment

### Phase 2 — Design System

Implement:

- Brand tokens
- Typography
- Buttons
- Inputs
- Cards
- Navigation
- Spacing and radius rules

### Phase 3 — Page Redesign

Implement in order:

1. Homepage
2. Menu
3. Product details
4. Cart
5. Checkout
6. Branch selection
7. Customer loyalty, if supported

### Phase 4 — Quality Assurance

Run available:

- Type checking
- Linting
- Unit tests
- Production build
- Responsive checks
- Accessibility checks
- Ordering flow tests

Fix introduced issues before completion.

## 11. Acceptance Criteria

The redesign is accepted when:

- All main pages follow the approved purple branding.
- The original Sushi Chef identity remains recognizable.
- Desktop, tablet, and mobile layouts are responsive.
- Existing ordering functionality still works.
- All visible buttons and controls function correctly.
- Existing APIs and backend contracts remain unchanged.
- Text and interactive controls meet accessibility requirements.
- No significant new console errors appear.
- The production build succeeds.
- Khmer and English layouts render correctly where supported.

## 12. Expected Deliverables

Provide:

1. Repository audit and gap analysis
2. Implemented design system
3. Updated responsive UI components
4. Redesigned existing pages
5. List of modified files
6. Before/after screenshots where available
7. Test results
8. Known limitations
9. Proposed future improvements

## 13. Final Codex Instructions

**Begin by auditing the repository.**

Then implement the redesign incrementally using the brand guidelines above.

Do not delete existing features.

Do not introduce fictional business information.

Do not change backend behavior without authorization.

Prioritize a polished, professional, conversion-focused restaurant ordering experience suitable for Sushi Chef Cambodia.

After implementation, summarize all changes, explain what was verified, and identify anything requiring stakeholder approval.
