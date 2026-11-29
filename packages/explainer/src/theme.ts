import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

export interface Theme {
  background: string;
  surface: string;
  foreground: string;
  muted: string;
  accent: string;
  accent_alt: string;
  warning: string;
  accent_warm: string;
  accent_pink: string;
  grid: string;
  font: string;
  mono: string;
}

export const defaultTheme: Theme = {
  background: '#17191D',
  surface: '#23262C',
  foreground: '#F3F4F6',
  muted: '#9AA1AB',
  accent: '#6E9BFF',
  accent_alt: '#44D7C4',
  warning: '#F5C451',
  accent_warm: '#FF9A6C',
  accent_pink: '#E879B9',
  grid: '#343841',
  font: 'Inter, "Segoe UI", sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};
