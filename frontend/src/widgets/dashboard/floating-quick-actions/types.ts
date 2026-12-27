import type React from 'react';

export interface QuickAction {
  id: string;
  icon: React.ReactNode;
  label: string;
  sub: string;
  path: string;
  bg: string;
  ring: string;
  category?: 'registro' | 'animal' | 'navegacion';
}
