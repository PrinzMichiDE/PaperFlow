/**
 * Fluent UI Theme Configuration for PaperFlow
 * Customizes Fluent UI tokens to match PaperFlow brand colors
 */

import { createLightTheme, createDarkTheme } from '@fluentui/react-components';
import type { BrandVariants, Theme } from '@fluentui/react-components';

// Brand color palette derived from PaperFlow's primary/accent colors
const brandColors: BrandVariants = {
  10: '#0a0a0f',
  20: '#1a1a24',
  30: '#2d2d3a',
  40: '#3d3d4a',
  50: '#4f46e5', // accent-600
  60: '#6366f1', // accent-500
  70: '#7c3aed', // primary-600
  80: '#8b5cf6', // primary-500
  90: '#a78bfa', // primary-400
  100: '#c4b5fd', // primary-300
  110: '#ddd6fe', // primary-200
  120: '#ede9fe', // primary-100
  130: '#f5f3ff', // primary-50
  140: '#ffffff',
  150: '#ffffff',
  160: '#ffffff',
};

/**
 * Light theme (optional, can be used for light mode toggle)
 */
export const lightTheme: Theme = createLightTheme(brandColors);

/**
 * Dark theme - primary theme for PaperFlow
 */
export const darkTheme: Theme = createDarkTheme(brandColors);

/**
 * PaperFlow theme - currently using dark theme
 * Can be extended with custom token overrides if needed
 */
export const paperFlowTheme: Theme = {
  ...darkTheme,
  // Custom token overrides can be added here
  // Example: borderRadiusCircular: '8px',
};

