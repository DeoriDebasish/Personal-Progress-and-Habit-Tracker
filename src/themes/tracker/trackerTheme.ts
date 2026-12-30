import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * Cream paper and dark ink by day, a navy sky by night. The parts stay quiet,
 * and color comes from the area a page or a card is about: src/areas.ts sets
 * --area, and everything here follows.
 *
 * The sky, the giant letters and anything that moves are in src/look.css.
 *
 * After editing this file, run: npm run theme
 */

const INK = '#0b1220';
const CREAM = '#f7f1e6';

const ink = (share: number) => `color-mix(in srgb, ${INK} ${share}%, transparent)`;
const cream = (share: number) => `color-mix(in srgb, ${CREAM} ${share}%, transparent)`;
/** The same share of ink by day and of cream by night. */
const veil = (light: number, dark = light): [string, string] => [ink(light), cream(dark)];

const pill = 'var(--radius-full)';
const quick = {
  transitionProperty: 'background-color, border-color, color, translate, scale, box-shadow',
  transitionDuration: 'var(--duration-fast)',
  transitionTimingFunction: 'var(--glide)',
};
const mono = {
  fontFamily: 'var(--font-family-code)',
  fontSize: '0.75rem',
  fontWeight: '500',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
};
const field = {
  base: {borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)', paddingInline: '0.75rem'},
};
const solid = {
  backgroundColor: 'var(--solid)',
  color: 'var(--on-solid)',
  ':hover': {backgroundColor: 'var(--solid-hover)'},
};
/** Large, heavy and close together. Astryx brings its own sizes for touch screens, so these are set twice. */
const titles = {
  '--text-heading-1-weight': '800',
  '--text-heading-2-weight': '800',
  '--text-heading-2-size': 'clamp(2rem, 1.4rem + 1.9vw, 3rem)',
  '--text-heading-2-leading': '1.02',
  '--text-heading-3-size': '1.5rem',
  '--text-heading-3-leading': '1.15',
  '--text-display-1-weight': '800',
  '--text-display-1-size': 'clamp(3.75rem, 2.4rem + 4vw, 6.5rem)',
  '--text-display-1-leading': '0.95',
  '--text-display-2-weight': '800',
  '--text-display-2-size': 'clamp(3rem, 2.2rem + 2.4vw, 4.5rem)',
  '--text-display-2-leading': '0.98',
  '--text-display-3-weight': '800',
  '--text-display-3-size': 'clamp(2.25rem, 1.8rem + 1.2vw, 3rem)',
  '--text-display-3-leading': '1',
};
/** The filled part of a bar is ink, so it reads on paper and on every color. */
const filled = {backgroundColor: 'currentColor', borderRadius: pill, transitionDuration: 'var(--duration-slow)'};

export const trackerTheme = defineTheme({
  name: 'tracker',
  extends: neutralTheme,
  typography: {
    scale: {base: 16, ratio: 1.2},
    body: {family: 'Space Grotesk Variable', fallbacks: '"Segoe UI", system-ui, sans-serif'},
    heading: {
      family: 'Bricolage Grotesque Variable',
      fallbacks: '"Space Grotesk Variable", system-ui, sans-serif',
      weights: {1: 'bold', 2: 'bold', 3: 'bold', 4: 'bold', 5: 'bold', 6: 'bold'},
    },
    code: {family: 'JetBrains Mono Variable', fallbacks: 'ui-monospace, Consolas, monospace'},
  },
  motion: {character: 'standard', tempo: 1},
  tokens: {
    '--color-text-primary': [INK, CREAM],
    '--color-text-secondary': ['#545d6e', '#aab6d0'],
    '--color-text-disabled': ['#8a90a0', '#75829f'],
    '--color-icon-primary': [INK, CREAM],
    '--color-icon-secondary': ['#545d6e', '#aab6d0'],
    '--color-icon-disabled': ['#8a90a0', '#75829f'],

    '--color-background-body': ['#fff9f1', '#0b1733'],
    '--color-background-surface': ['#ffffff', '#142346'],
    '--color-background-card': ['#ffffff', '#142346'],
    '--color-background-popover': ['#ffffff', '#1a2c57'],
    '--color-background-muted': ['#f6efe2', '#1a2c57'],

    '--color-accent': [INK, CREAM],
    '--color-on-accent': [CREAM, INK],
    '--color-text-accent': [INK, CREAM],
    '--color-icon-accent': [INK, CREAM],
    '--color-accent-muted': veil(8, 12),

    '--color-border': veil(13, 15),
    '--color-border-emphasized': veil(24, 26),
    '--color-border-control': ['#7d8494', '#8b98b5'],
    '--color-neutral': veil(6, 9),
    '--color-track': veil(12, 16),
    '--color-overlay-hover': veil(5, 8),
    '--color-overlay-pressed': veil(9, 13),
    '--color-overlay': ['#0b172d73', '#030817b3'],
    '--color-tint-hover': [INK, CREAM],
    '--color-shadow': ['#0b22402e', '#0000005c'],
    '--color-text-error': ['#b3261e', '#ffa79c'],
    '--color-error': ['#d0342a', '#ff8a7a'],

    '--radius-inner': '0.5rem',
    '--radius-element': '0.875rem',
    '--radius-container': '1.5rem',
    '--radius-page': '1.75rem',

    '--size-element-sm': '2.25rem',
    '--size-element-md': '2.75rem',
    '--size-element-lg': '3rem',

    '--font-weight-normal': '400',
    '--font-weight-medium': '500',
    '--font-weight-semibold': '600',
    '--font-weight-bold': '700',
    ...titles,

    '--shadow-low': '0 1px 2px var(--color-shadow)',
    '--shadow-med': '0 14px 32px -14px var(--color-shadow), 0 2px 6px -2px var(--color-shadow)',
    '--shadow-high': '0 40px 80px -28px light-dark(#0b224080, #000000b3)',
  },
  adaptations: {rules: [{when: {width: {below: 'lg'}, pointer: 'coarse'}, value: {tokens: titles}}]},
  localTokens: {
    /** Starts fast and settles without a bounce. */
    '--glide': 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    '--area': '#9fd3fa',
    '--solid': `light-dark(${INK}, ${CREAM})`,
    '--solid-hover': 'light-dark(#25304a, #ffffff)',
    '--on-solid': `light-dark(${CREAM}, ${INK})`,
    '--glass': 'light-dark(#1a4f8a8c, #0d1c4099)',
    '--glass-hover': 'light-dark(#1a4f8ad9, #0d1c40e6)',
  },
  components: {
    'app-shell': {'variant:sky': {backgroundColor: 'transparent'}},
    heading: {base: {letterSpacing: '-0.03em', textWrap: 'balance'}},
    text: {
      'type:display-1': {letterSpacing: '-0.045em'},
      'type:display-2': {letterSpacing: '-0.04em'},
      'type:display-3': {letterSpacing: '-0.035em'},
    },

    button: {
      base: {...quick, borderRadius: pill, fontWeight: '600', ':active': {scale: '0.97'}},
      'variant:primary': solid,
      'variant:secondary': {
        backgroundColor: 'transparent',
        boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
        ':hover': {backgroundColor: 'var(--color-overlay-hover)'},
      },
      /** White, for the main button on the sky. */
      'variant:cloud': {
        ...mono,
        backgroundColor: '#ffffff',
        color: INK,
        boxShadow: '0 10px 28px -8px #0b224066',
        ':hover': {translate: '0 -2px', boxShadow: '0 18px 34px -10px #0b224080'},
      },
      /** See-through, for the second button on the sky. */
      'variant:glass': {
        ...mono,
        backgroundColor: 'var(--glass)',
        color: 'inherit',
        boxShadow: 'inset 0 0 0 1px color-mix(in srgb, currentColor 48%, transparent)',
        ':hover': {backgroundColor: 'var(--glass-hover)'},
      },
      'size:sm': {paddingInline: '0.9375rem'},
      'size:md': {paddingInline: '1.125rem'},
      'size:lg': {paddingInline: '1.625rem'},
    },

    card: {
      base: {borderRadius: 'var(--radius-page)', borderWidth: '0', padding: 'var(--spacing-6)'},
      /** A flat field in the color of its area. Ink goes on it, day and night. */
      'variant:tile': {
        backgroundColor: 'var(--area)',
        color: INK,
        colorScheme: 'light',
        '--color-text-primary': INK,
        '--color-text-secondary': ink(78),
        '--color-icon-primary': INK,
        '--color-icon-secondary': ink(78),
        '--color-border': ink(18),
        '--color-track': ink(16),
      },
    },

    'checkbox-indicator': {
      base: {
        ...quick,
        inlineSize: '1.75rem',
        blockSize: '1.75rem',
        borderRadius: pill,
        borderWidth: '2px',
        borderColor: 'var(--color-text-primary)',
        backgroundColor: 'transparent',
      },
      checked: {backgroundColor: 'var(--area)', borderColor: 'var(--area)', color: INK},
      disabled: {borderColor: 'var(--color-border-emphasized)'},
    },
    'checkbox-indicator-check': {base: {color: INK, inlineSize: '1rem', blockSize: '1rem', strokeWidth: '3.5'}},
    'checkbox-list-item': {
      base: {...quick, minHeight: '4rem', borderRadius: '0', ':hover': {backgroundColor: 'transparent'}},
    },

    'text-input': field,
    'number-input': field,
    'text-area': field,
    'date-input': field,
    'field-label': {base: {fontWeight: '600'}},

    'segmented-control': {
      base: {borderRadius: pill, backgroundColor: 'var(--color-neutral)', padding: '0.25rem'},
    },
    'segmented-control-item': {
      base: {borderRadius: pill, fontWeight: '500'},
      selected: {backgroundColor: 'var(--solid)', color: 'var(--on-solid)', boxShadow: 'none'},
    },
    'toggle-button': {
      base: {
        ...quick,
        borderRadius: pill,
        backgroundColor: 'var(--color-neutral)',
        fontWeight: '500',
        // Its own name for this state does not reach the buttons in a group.
        ':where([aria-pressed="true"])': {backgroundColor: 'var(--area)', color: INK},
      },
      // Narrow enough for the seven days of a week on one line.
      'size:sm': {paddingInline: '0.75rem'},
    },

    'progress-bar-track': {base: {height: '6px', borderRadius: pill, backgroundColor: 'var(--color-track)'}},
    'progress-bar-fill': {base: filled, 'variant:neutral': filled, 'variant:accent': filled},

    dialog: {base: {borderRadius: 'var(--radius-page)', borderWidth: '0', boxShadow: 'var(--shadow-high)'}},
    'alert-dialog': {base: {borderRadius: 'var(--radius-page)', borderWidth: '0', boxShadow: 'var(--shadow-high)'}},
    'dropdown-menu': {
      base: {borderRadius: '1.25rem', padding: 'var(--spacing-2)', marginBlock: 'var(--spacing-2)', boxShadow: 'var(--shadow-high)'},
    },
    'dropdown-menu-section-heading': {base: {...mono, color: 'var(--color-text-secondary)'}},
    'dropdown-menu-item': {base: {borderRadius: '0.75rem'}},
    popover: {base: {borderRadius: '1.25rem'}},
    tooltip: {base: {borderRadius: '0.625rem'}},
    banner: {base: {borderRadius: '0'}},
    'table-header-cell': {base: {...mono, color: 'var(--color-text-secondary)'}},
    'collapsible-trigger': {base: {borderRadius: '0.875rem'}},
  },
});
