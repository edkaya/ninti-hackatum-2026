import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

export const nintiPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{slate.50}',
      100: '{slate.100}',
      200: '{slate.200}',
      300: '{slate.300}',
      400: '{slate.400}',
      500: '{slate.500}',
      600: '{slate.600}',
      700: '{slate.700}',
      800: '{slate.800}',
      900: '{slate.900}',
      950: '{slate.950}',
    },
    colorScheme: {
      light: {
        primary: { color: '#202936', contrastColor: '#ffffff', hoverColor: '#344358', activeColor: '#111923' },
        highlight: { background: '#edf0f4', focusBackground: '#e0e6ee', color: '#171d26', focusColor: '#171d26' },
      },
    },
  },
});
