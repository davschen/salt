import type { Cook, Recipe } from './types';

/**
 * Sample data with early-days numbers (a new app: tens of likes, a handful of cooks).
 * Times are relative to now so "2 days ago" stays true. Replaced by Supabase later.
 */
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const creators = {
  maria: { id: 'c-maria', name: "Maria's kitchen" },
  theo: { id: 'c-theo', name: 'Theo cooks' },
  priya: { id: 'c-priya', name: 'Priya at home' },
  kenji: { id: 'c-kenji', name: 'Kenji Park' },
  ana: { id: 'c-ana', name: 'Ana bakes' },
};

export const SAMPLE_RECIPES: Recipe[] = [
  {
    id: 'r-chicken',
    title: 'Crispy garlic chicken',
    creator: creators.maria,
    access: 'paid',
    pick: true,
    postedAt: ago(48),
    likes: 34,
    cookCount: 5,
    media: { kind: 'sample', hue: 0 },
  },
  {
    id: 'r-gnocchi',
    title: 'Brown butter gnocchi',
    creator: creators.theo,
    access: 'free',
    pick: true,
    postedAt: ago(5),
    likes: 9,
    cookCount: 1,
    media: { kind: 'sample', hue: -18 },
  },
  {
    id: 'r-corn',
    title: 'Charred corn salad',
    creator: creators.priya,
    access: 'free',
    pick: false,
    postedAt: ago(26),
    likes: 12,
    cookCount: 2,
    media: { kind: 'sample', hue: 28 },
  },
  {
    id: 'r-salmon',
    title: 'Miso glazed salmon',
    creator: creators.kenji,
    access: 'paid',
    pick: false,
    postedAt: ago(72),
    likes: 58,
    cookCount: 8,
    media: { kind: 'sample', hue: -34 },
  },
  {
    id: 'r-dal',
    title: 'Weeknight dal',
    creator: creators.priya,
    access: 'free',
    pick: false,
    postedAt: ago(96),
    likes: 6,
    cookCount: 0,
    media: { kind: 'sample', hue: 14 },
  },
  {
    id: 'r-cake',
    title: 'Olive oil cake',
    creator: creators.ana,
    access: 'paid',
    pick: false,
    postedAt: ago(170),
    likes: 21,
    cookCount: 3,
    media: { kind: 'sample', hue: -8 },
  },
];

const cook = (id: string, name: string, hours: number, photo: boolean): Cook => ({
  id,
  name,
  cookedAt: ago(hours),
  photo,
});

export const SAMPLE_COOKS: Record<string, Cook[]> = {
  'r-chicken': [
    cook('k1', 'Sam Patel', 5, true),
    cook('k2', 'Ana Ruiz', 22, true),
    cook('k3', 'Lena Brandt', 2, false),
    cook('k4', 'Jun Okafor', 20, false),
    cook('k5', 'Marco Silva', 30, false),
  ],
  'r-gnocchi': [cook('k6', 'Ivy Chen', 1, true)],
  'r-corn': [cook('k7', 'Ben Torres', 8, true), cook('k8', 'Noor Haddad', 3, false)],
  'r-salmon': [
    cook('k9', 'Rosa Diaz', 6, true),
    cook('k10', 'Ana Ruiz', 22, true),
    cook('k11', 'Tom Weller', 50, true),
    cook('k12', 'Ivy Chen', 4, false),
    cook('k13', 'Dev Shah', 24, false),
    cook('k14', 'Lena Brandt', 26, false),
    cook('k15', 'Kofi Mensah', 52, false),
    cook('k16', 'Hana Mori', 55, false),
  ],
  'r-dal': [],
  'r-cake': [
    cook('k17', 'Mia Laurent', 72, true),
    cook('k18', 'Sam Patel', 48, false),
    cook('k19', 'Theo Grant', 120, false),
  ],
};
