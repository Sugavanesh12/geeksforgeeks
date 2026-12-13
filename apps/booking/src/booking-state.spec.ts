import { describe, expect, it } from 'vitest';
import { BookingStateService } from './booking-state';

describe('BookingStateService', () => {
  it('starts with one Coastliner traveller and no bike', () => {
    expect(new BookingStateService().payload()).toEqual({ tripId: 'coast', travellers: 1, bike: false, total: 120 });
  });

  it('updates the fare for all travellers and charges the bike once', () => {
    const state = new BookingStateService();
    state.chooseTrip('alpine');
    state.setTravellers(2);
    state.setBike(true);
    expect(state.total()).toBe(330);
    state.setBike(false);
    expect(state.total()).toBe(300);
  });

  it('retains valid choices after invalid input and restores defaults on reset', () => {
    const state = new BookingStateService();
    state.chooseTrip('alpine');
    state.chooseTrip('missing');
    state.setTravellers(3);
    for (const count of [0, 5, 1.5]) state.setTravellers(count);
    state.setBike(true);
    expect(state.payload()).toEqual({ tripId: 'alpine', travellers: 3, bike: true, total: 480 });
    state.reset();
    expect(state.payload()).toEqual(new BookingStateService().payload());
  });
});
