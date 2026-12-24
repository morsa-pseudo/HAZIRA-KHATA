import type { ThemePaletteId } from '../types/attendance';

export interface PaletteOption {
  id: ThemePaletteId;
  name: string;
  description: string;
  lightSwatch: {
    primary: string;
    container: string;
    tertiary: string;
    surface: string;
  };
  darkSwatch: {
    primary: string;
    container: string;
    tertiary: string;
    surface: string;
  };
}

export const PALETTE_OPTIONS: PaletteOption[] = [
  {
    id: 'sage',
    name: 'Botanical Sage',
    description: 'Calm green tonal surfaces with cool cyan accents',
    lightSwatch: {
      primary: '#2d6a4f',
      container: '#b7e4c7',
      tertiary: '#3a6475',
      surface: '#f5f9f6',
    },
    darkSwatch: {
      primary: '#8bd8b0',
      container: '#145137',
      tertiary: '#a2cde0',
      surface: '#0f1511',
    },
  },
  {
    id: 'teal',
    name: 'Ocean Teal',
    description: 'Crisp mineral blue-green with soft slate contrast',
    lightSwatch: {
      primary: '#006874',
      container: '#9eeffd',
      tertiary: '#525e7d',
      surface: '#f4f9fa',
    },
    darkSwatch: {
      primary: '#82d3e0',
      container: '#004f58',
      tertiary: '#bac6ea',
      surface: '#0e1416',
    },
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    description: 'Classic Material expressive cobalt with soft mauve',
    lightSwatch: {
      primary: '#4355b9',
      container: '#dee0ff',
      tertiary: '#77536d',
      surface: '#f7f7fd',
    },
    darkSwatch: {
      primary: '#bac3ff',
      container: '#2a3ca0',
      tertiary: '#e6bad7',
      surface: '#11121a',
    },
  },
  {
    id: 'amber',
    name: 'Sunset Amber',
    description: 'Warm ochre primary paired with olive tertiary tones',
    lightSwatch: {
      primary: '#934b00',
      container: '#ffdcc2',
      tertiary: '#5d6235',
      surface: '#faf6f2',
    },
    darkSwatch: {
      primary: '#ffb77c',
      container: '#703800',
      tertiary: '#c6cb95',
      surface: '#17120e',
    },
  },
  {
    id: 'plum',
    name: 'Expressive Plum',
    description: 'Vibrant violet container hierarchy with muted rose',
    lightSwatch: {
      primary: '#7c40a8',
      container: '#f0dbff',
      tertiary: '#805158',
      surface: '#f9f6fb',
    },
    darkSwatch: {
      primary: '#ddb8ff',
      container: '#62248f',
      tertiary: '#f3b7be',
      surface: '#151118',
    },
  },
  {
    id: 'rose',
    name: 'Terracotta Rose',
    description: 'Berry primary surfaces balanced by soft bronze accents',
    lightSwatch: {
      primary: '#a33757',
      container: '#ffd9e1',
      tertiary: '#7b5733',
      surface: '#fbf6f6',
    },
    darkSwatch: {
      primary: '#ffb1c4',
      container: '#851d40',
      tertiary: '#edc092',
      surface: '#181113',
    },
  },
];
