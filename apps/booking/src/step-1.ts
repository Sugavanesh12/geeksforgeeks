import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { BookingStateService } from './booking-state';
import type { Trip } from './fixtures';

@Component({
  imports: [RouterLink, MatButtonModule, MatRadioModule],
  template: `
    <p class="eyebrow">Step 1 of 4</p><h1 tabindex="-1">Choose your trip</h1>
    <mat-radio-group aria-label="Available trips" [value]="state.trip().id" (change)="state.chooseTrip($event.value)">
      @for (trip of catalogue(); track trip.id) {
        <mat-radio-button [value]="trip.id">
          <strong>{{ trip.name }}</strong><span>{{ trip.origin }} to {{ trip.destination }}</span>
          <span>{{ trip.date }} · £{{ trip.fare }} per traveller</span>
        </mat-radio-button>
      }
    </mat-radio-group>
    @if (error()) { <p role="alert">Could not load trips. Refresh to try again.</p> }
    @if (catalogue().length) { <div class="actions"><a mat-flat-button routerLink="../step-2">Continue to travellers</a></div> }
  `,
})
export class TripStep {
  readonly state = inject(BookingStateService);
  readonly catalogue = signal<readonly Trip[]>([]);
  readonly error = signal(false);

  constructor() {
    inject(HttpClient).get<Trip[]>('/api/trips').subscribe({
      next: trips => this.catalogue.set(trips),
      error: () => this.error.set(true),
    });
  }
}
