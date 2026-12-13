import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it } from 'vitest';
import { ReviewStep } from './step-4';
import { BookingStateService } from './booking-state';

it('renders the total for two £120 fares and a single £30 extra', async () => {
  TestBed.configureTestingModule({ imports: [ReviewStep], providers: [provideRouter([]), provideHttpClient()] });
  const state = TestBed.inject(BookingStateService);
  state.setTravellers(2);
  state.setBike(true);
  const fixture = TestBed.createComponent(ReviewStep);
  await fixture.whenStable();
  expect(fixture.nativeElement.querySelector('[data-testid=total]').textContent.trim()).toBe('£270');
});
