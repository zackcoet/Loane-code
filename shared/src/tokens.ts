/**
 * Loane design tokens — the ONLY file allowed to contain a raw colour or a
 * raw font size. A lint rule enforces that; see docs/design-system.md.
 *
 * TWO LAYERS, on purpose.
 *
 *   palette   what a colour IS.      palette.ink900 = '#231619'
 *   color     what a colour is FOR.  color.text.primary = palette.ink900
 *
 * Screens only ever touch the second layer. That way "make the borders a
 * little softer" is one edit here instead of forty edits across the app,
 * and a rebrand changes `palette` alone.
 *
 * If you catch yourself wanting `palette.x` inside a screen, the token you
 * actually need is missing — add it to `color` rather than reaching past it.
 */

// ---------------------------------------------------------------------------
// Layer 1 — the raw palette
// ---------------------------------------------------------------------------

/**
 * Brand colours. EXPERIMENT, December 2026: Ella's ring logo.
 *
 * Two colours and black, taken straight from the ring artwork:
 *
 *   lime  the left ring. A highlight, a background, never ink.
 *   red   the right ring. The thing we most want tapped.
 *   black every word and every glyph; lighter text is see-through
 *         black rather than a grey, so it sits on any background.
 *
 * Measured against the white page.
 */
const brandPalette = {
  // --- Brand --------------------------------------------------------------
  /**
   * The highlight. BACKGROUND ONLY, always under black text: 12.6:1 that
   * way round, 1.7:1 as ink on white, which is invisible. Same rule
   * chartreuse taught us.
   */
  lime: '#BBD226',
  /** The primary action. 5.4:1 under white, 5.4:1 as ink on white. */
  red: '#C7214A',

  // Pale versions, for occasion pills and quiet fills.
  limeSoft: '#F1F6D4',
  redSoft: '#FBE4EA',
  /** The band behind a summary or a group of rows. Neutral, not cream. */
  mist: '#F4F4F2',
  mistDeep: '#EBEBE7',

  // --- Black, and see-through black ---------------------------------------
  //
  // Text weights are black at different opacities rather than a ramp of
  // greys, so secondary text keeps the same neutral on lime, red tints
  // or white. Ratios are on white.
  /** Body text and headings. 21:1. */
  ink900: '#000000',
  /** Secondary text. 6.3:1. */
  ink600: 'rgba(0, 0, 0, 0.62)',
  /** Muted text. 4.7:1, just over the threshold. */
  ink400: 'rgba(0, 0, 0, 0.55)',
  /** Disabled and placeholder. Large text and glyphs only. */
  ink300: 'rgba(0, 0, 0, 0.38)',
  /** Hairlines. See-through, so they read the same on white and mist. */
  line18: 'rgba(0, 0, 0, 0.18)',
  line10: 'rgba(0, 0, 0, 0.10)',
  // Opaque, because these sit UNDER things (photo placeholders, pressed
  // rows) and a see-through fill would let the layer beneath show.
  grey100: '#EEEEEE',
  grey50: '#F5F5F5',
  black: '#000000',
  white: '#FFFFFF',

  // Status
  green700: '#1F7A4D',
  amber700: '#B8860B',

  /**
   * Translucent blacks for sitting on photographs. A label or a dimmed
   * backdrop has to work on top of an arbitrary photo, and no flat
   * surface colour does that.
   */
  scrim65: 'rgba(0, 0, 0, 0.65)',
  scrim35: 'rgba(0, 0, 0, 0.35)',
  shadow35: 'rgba(0, 0, 0, 0.35)',
  /** The soft lift under a white card on a white page. */
  shadow08: 'rgba(0, 0, 0, 0.08)',
} as const;

/**
 * EXPERIMENT, December 2026: which colours the app wears. One word here
 * switches everything, so going back is a one-word change.
 *
 *   amaranth  Ella's pick, 2026-12-21: wine, brick, gold, pale blue, mint
 *   rings     chartreuse and raspberry, from her ring artwork
 *   mono      black and white
 */
export type ThemeName = 'amaranth' | 'rings' | 'mono';
export const THEME = 'amaranth' as ThemeName;

type Palette = Record<keyof typeof brandPalette | RoleColour, string>;

/**
 * Jobs that some themes give a colour of their own. In `rings` and
 * `mono` they all collapse onto red or black.
 */
type RoleColour =
  /** Main buttons, and the right ring with the script wordmark. */
  | 'primary'
  /** Selected chips and tabs, badges, stars. White text on it. */
  | 'selected'
  /** The renter's side of a booking, and the only text readable on it. */
  | 'renter'
  | 'onRenter'
  /** The canvas behind everything. Cards on it are white. */
  | 'page'
  /** Selected filters and free days, and the only text readable on it. */
  | 'accent'
  | 'onAccent';

const THEMES: Record<ThemeName, Palette> = {
  /**
   * Her five: #7D1538 amaranth, #BC2C1A brick, #DACC3E gold, #7FB7BE
   * blue, #D3F3EE mint. Gold and blue are BACKGROUNDS ONLY, under dark
   * text (11:1 and 8:1); as ink on white they are too pale to read.
   * Added to hers: a near-black wine for text, a warm off-white page,
   * and her blue lightened for the wide bands.
   */
  amaranth: {
    ...brandPalette,
    lime: '#DACC3E',
    red: '#BC2C1A',
    primary: '#7D1538',
    selected: '#7D1538',
    renter: '#7FB7BE',
    onRenter: '#2A0A14',
    page: '#FAF7F0',
    accent: '#7FB7BE',
    onAccent: '#2A0A14',
    limeSoft: '#F7F3CF',
    redSoft: '#F8E3E6',
    // Her blue, lightened. Mint was so pale on off-white it vanished.
    mist: '#D9EAEC',
    mistDeep: '#C4DEE2',
    grey50: '#F1EDE4',
    grey100: '#E9E4D9',
    ink900: '#2A0A14',
    ink600: 'rgba(42, 10, 20, 0.72)',
    ink400: 'rgba(42, 10, 20, 0.64)',
    ink300: 'rgba(42, 10, 20, 0.42)',
  },
  rings: {
    ...brandPalette,
    primary: brandPalette.red,
    selected: brandPalette.black,
    renter: brandPalette.red,
    onRenter: brandPalette.white,
    page: brandPalette.white,
    accent: brandPalette.black,
    onAccent: brandPalette.white,
  },
  mono: {
    ...brandPalette,
    lime: '#E2E2E2',
    red: '#000000',
    limeSoft: '#F0F0F0',
    redSoft: '#F0F0F0',
    green700: '#000000',
    amber700: '#000000',
    primary: '#000000',
    selected: '#000000',
    renter: '#000000',
    onRenter: '#FFFFFF',
    page: '#FFFFFF',
    accent: '#000000',
    onAccent: '#FFFFFF',
  },
};

export const palette = THEMES[THEME];

/**
 * What each garment colour LOOKS like, for the dot on a colour chip.
 *
 * Not brand colours and never used as ink or a fill anywhere else: these
 * describe a piece of clothing. Keys match COLOR_NAMES in constants.ts.
 * A print has no one colour, so its dot is two halves.
 */
const garment = {
  black: ['#111111'],
  white: ['#FFFFFF'],
  cream: ['#F3EAD7'],
  tan: ['#C9A57A'],
  brown: ['#6B4228'],
  grey: ['#9A9A9A'],
  denim: ['#5A7BA6'],
  navy: ['#1F2D4F'],
  blue: ['#3E7CE0'],
  green: ['#3F8F52'],
  yellow: ['#F2CF3B'],
  orange: ['#EE8434'],
  red: ['#D3263A'],
  garnet: ['#73000A'],
  pink: ['#F2A7C3'],
  purple: ['#7E4FB8'],
  gold: ['#CFAE5A'],
  silver: ['#C9CCD1'],
  print: ['#F2A7C3', '#3E7CE0'],
} as const;

// ---------------------------------------------------------------------------
// Layer 2 — named by purpose
// ---------------------------------------------------------------------------

export const color = {
  text: {
    /** Black. 21:1 on white. */
    primary: palette.ink900,
    secondary: palette.ink600,
    muted: palette.ink400,
    /** On red, black, or a photograph. */
    inverse: palette.white,
    disabled: palette.ink300,
    error: palette.red,
    /** Headings and the wordmark. Black, same as the body. */
    heading: palette.ink900,
  },

  surface: {
    /** The page. Off-white in `amaranth`, so white cards show on it. */
    page: palette.page,
    /**
     * A banded section: a summary block, the strip behind a header.
     * Use it to break a long white screen into parts, not to fill one.
     */
    section: palette.mist,
    /** A card or sheet. White, with `shadow.card` to lift it. */
    raised: palette.white,
    /** A quietly shaded block: image placeholders, pressed rows. */
    muted: palette.grey50,
    /** Filled dark, e.g. a pressed state that must read as solid. */
    inverse: palette.black,
    disabled: palette.grey100,
  },

  border: {
    /** The hairline used almost everywhere. */
    default: palette.line10,
    strong: palette.line18,
    /** A focused input. */
    focus: palette.ink900,
    /** Selected tabs and small active indicators. */
    accent: palette.selected,
    inverse: palette.black,
    error: palette.red,
  },

  /** Glyphs and icons. Black. */
  icon: {
    default: palette.ink900,
    muted: palette.ink400,
    inverse: palette.white,
  },

  button: {
    /** The primary action, with a white label. */
    primary: { background: palette.primary, label: palette.white },
    /** The + in the tab bar, and unread dots: the loudest thing on screen. */
    add: { background: palette.red, label: palette.white },
    /**
     * Black. For a primary action that should NOT feel celebratory,
     * such as reporting another student.
     */
    dark: { background: palette.black, label: palette.white },
    outline: { background: palette.white, border: palette.line18, label: palette.primary },
    disabled: { background: palette.grey100, label: palette.ink300 },
  },

  /** Something chosen or open: a selected filter, a free day. */
  accent: { background: palette.accent, label: palette.onAccent },

  status: {
    success: palette.green700,
    warning: palette.amber700,
    error: palette.red,
  },

  brand: {
    lime: palette.lime,
    red: palette.red,
  },

  /**
   * THE MARK. Two interlocking rings: lime bottom left, red top right.
   *
   * Listed apart from `role` on purpose: the logo is pure brand, and
   * reading `color.role.renter` into it would make the mark look like it
   * meant something.
   */
  logo: {
    left: palette.lime,
    right: palette.primary,
    /** LOANE, under the mark. */
    wordmark: palette.ink900,
    /** Paints the ring artwork one colour; undefined keeps its own two. */
    ringsTint: THEME === 'mono' ? palette.black : undefined,
  },

  /**
   * WHO AN ELEMENT IS FOR. Ella's rule, and the spine of the palette.
   * Colours below are the `rings` theme; `amaranth` uses gold for
   * lender, blue under dark text for renter, and wine for shared.
   *
   *   lender  lime, black text  : her closet, her earnings, her requests
   *                               to answer, listing a piece
   *   renter  red, white text   : borrowing and buying, her side of a
   *                               booking
   *   shared  black, white text : anything that belongs to neither:
   *                               likes, follow, selected filters, badges
   *
   * Every `label` is the only readable foreground for its background.
   * Lime is never ink.
   */
  role: {
    lender: {
      background: palette.lime,
      border: palette.lime,
      label: palette.ink900,
    },
    renter: {
      background: palette.renter,
      border: palette.renter,
      label: palette.onRenter,
    },
    shared: {
      background: palette.selected,
      border: palette.selected,
      label: palette.white,
    },
  },

  /**
   * An occasion pill on a post. Pale fills under black text, never lime
   * or red at full strength, because an occasion is a label and must not
   * compete with a role.
   */
  occasion: {
    gameday: palette.limeSoft,
    going_out: palette.redSoft,
    formal: palette.redSoft,
    date_function: palette.redSoft,
    rush: palette.limeSoft,
    vacation: palette.mist,
    wedding: palette.mistDeep,
    graduation: palette.limeSoft,
  },

  /**
   * The dot beside a campus name. Real campuses carry their own
   * `brandColor` in Firestore; this is the fallback. We use a school's
   * colour, never its logo, which is trademarked.
   */
  campus: { dotFallback: palette.red },

  /**
   * Sitting on top of a photograph. `onPhoto` is the chip behind a price
   * laid over an image; `behindPanel` dims the screen behind the side
   * menu; `textOnPhoto` keeps the double-tap heart visible on a pale photo.
   */
  scrim: {
    onPhoto: palette.scrim65,
    behindPanel: palette.scrim35,
  },
  shadow: {
    textOnPhoto: palette.shadow35,
    /** The lift under a white card. Barely there, on purpose. */
    card: palette.shadow08,
    /**
     * Under the logo on the welcome screen. Plain black; the softness
     * comes from the low opacity and wide radius set where it is used.
     */
    logo: palette.ink900,
  },
  /** The dot on a garment colour chip. See `garment` above. */
  swatch: garment,
  /** Ring around a swatch, so white and cream show on a white page. */
  swatchRing: palette.line18,
} as const;

// ---------------------------------------------------------------------------
// Type scale
// ---------------------------------------------------------------------------

/**
 * Raw sizes. Screens should use `type.*` below, not these — the named
 * roles are what keep two screens from drifting a point apart.
 */
export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  '2xl': 22,
  '3xl': 26,
  '4xl': 32,
  /** The tappable stars on a review form. */
  '5xl': 38,
  /** The heart that flashes up when you double tap a photo. */
  '6xl': 96,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** Named text roles. `size` is a number so React Native can use it directly. */
export const type = {
  /**
   * The serif. A hero headline, an onboarding line, an empty state —
   * the places the brand gets to speak rather than label.
   *
   * DM Serif Display has one weight, so `weight` here is regular and the
   * size does the work. Never use it for body copy.
   */
  display: { size: 34, lineHeight: 40, weight: fontWeight.regular },
  h1: { size: fontSize['4xl'], lineHeight: 38, weight: fontWeight.bold },
  h2: { size: fontSize['3xl'], lineHeight: 32, weight: fontWeight.bold },
  h3: { size: fontSize.xl, lineHeight: 26, weight: fontWeight.semibold },
  /** Default body copy. */
  body: { size: fontSize.lg, lineHeight: 24, weight: fontWeight.regular },
  bodySmall: { size: fontSize.md, lineHeight: 21, weight: fontWeight.regular },
  /** Titles, tabs and field labels. Sentence case; see LABEL_CASE. */
  label: { size: 14, lineHeight: 19, weight: fontWeight.semibold, letterSpacing: 0 },
  /** The floor. Tab labels, stat captions. Nothing smaller than this. */
  caption: { size: 12, lineHeight: 16, weight: fontWeight.medium, letterSpacing: 0 },
  button: { size: 16, lineHeight: 21, weight: fontWeight.semibold, letterSpacing: 0 },
} as const;

/**
 * How labels, titles and buttons are cased. Everything was uppercase and
 * letter-spaced until Ella asked for a softer feel (2026-12-21). Put
 * 'uppercase' here to bring the old look back.
 */
export const LABEL_CASE = 'none' as 'none' | 'uppercase';

// ---------------------------------------------------------------------------
// Space, shape and size
// ---------------------------------------------------------------------------

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
  /** Standard left/right page gutter. */
  screenPadding: 24,
} as const;

export const radius = {
  none: 0,
  sm: 4,
  md: 8,
  /** Cards, buttons and the labels that sit on photos. */
  panel: 12,
  lg: 16,
  /** A feed card. Softer than the rest of the app, on purpose. */
  card: 20,
  pill: 999,
} as const;

export const borderWidth = {
  hairline: 1,
  thick: 2,
} as const;

/**
 * Icon sizes. Sized against what a real social app uses — Instagram's tab
 * icons sit around 26–28pt — so nothing reads as undersized on a phone.
 */
export const iconSize = {
  sm: 18,
  /** Top bar: hamburger, search, settings. */
  md: 26,
  /** The back chevron, and anything else wanting a large glyph. */
  lg: 28,
  /**
   * Bottom tab bar.
   *
   * Deliberately its own size rather than sharing `lg` with the back
   * chevron: a tab icon is the only thing on its row, is aimed at with
   * a thumb rather than read, and was undersized against the 92pt bar
   * it sits in.
   */
  tab: 33,
} as const;

/**
 * Control sizing. `minTapTarget` is Apple's recommended minimum; every
 * button and icon in the app must meet it, using hit slop where the glyph
 * itself is smaller.
 */
export const controls = {
  minTapTarget: 44,
  buttonHeight: 56,
  buttonHeightSmall: 44,
  inputHeight: 48,
  headerHeight: 56,
  /** Single-line rounded chip, e.g. the occasion filters on Discover. */
  chipHeight: 34,
  /** Square thumbnail in a photo grid. */
  thumbnail: 88,
} as const;

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

/**
 * Font family names, as registered in mobile/src/theme/fonts.ts.
 *
 * ONE NAME PER WEIGHT, deliberately. `fontWeight` is ignored for an
 * embedded font on Android and only approximated on iOS — each weight is
 * its own file and must be asked for by name. Use `fontFamilyFor()`
 * rather than setting a family and a weight and hoping.
 */
export const fonts = {
  /** Figtree 400. Body copy. */
  body: 'LoaneBody',
  /** Figtree 500. Small uppercase labels. */
  medium: 'LoaneBodyMedium',
  /** Figtree 600. Buttons. */
  semibold: 'LoaneBodySemibold',
  /** Figtree 700. Headings. */
  heading: 'LoaneHeading',
  /**
   * DM Serif Display 400. The big moments only — a hero headline, an
   * onboarding line, an empty state. It has one weight and no italic,
   * so it is not a body face and must never be asked to be one.
   */
  display: 'LoaneDisplay',
} as const;

/** The Figtree family carrying a given numeric weight. */
export function fontFamilyFor(weight: string): string {
  if (weight === '700') return fonts.heading;
  if (weight === '600') return fonts.semibold;
  if (weight === '500') return fonts.medium;
  return fonts.body;
}

export const taglines = {
  primary: 'Style. Shared.',
  secondary: 'One app. Every occasion.',
  tertiary: 'Your closet just got a lot bigger.',
} as const;

export const brand = {
  name: 'Loane',
  website: 'https://joinloane.com',
  supportEmail: 'team@joinloane.com',
  palette,
  color,
  type,
  fontSize,
  fontWeight,
  fonts,
  spacing,
  radius,
  borderWidth,
  iconSize,
  controls,
  taglines,
} as const;
