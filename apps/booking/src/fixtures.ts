export const trips = [
  { id: 'coast', name: 'Coastliner', origin: 'Harbour Central', destination: 'Coral Bay', date: '18 January 2027', fare: 120 },
  { id: 'alpine', name: 'Alpine Express', origin: 'Harbour Central', destination: 'Summit Vale', date: '19 January 2027', fare: 150 },
] as const;
export type Trip = (typeof trips)[number];
export const bikeFee = 30;
export const confirmation = { reference: 'WL-270118' };
