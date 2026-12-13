import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { BookingStateService } from './booking-state';

@Component({
  imports: [RouterLink, MatButtonModule],
  template: `
    <p class="eyebrow">Step 2 of 4</p><h1 tabindex="-1">Travellers</h1>
    <label for="travellers">Number of travellers</label>
    <select id="travellers" [value]="state.travellers()" (change)="state.setTravellers(+$any($event.target).value)">
      <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option>
    </select>
    <p>£{{ state.trip().fare }} per traveller</p>
    @if (error()) { <p role="alert">Could not save your quote. Please try again.</p> }
    <div class="actions"><a mat-button routerLink="../step-1">Back</a>
    <button mat-flat-button [disabled]="busy()" (click)="advance()">Continue to extras</button></div>
  `,
})
export class TravellerStep {
  readonly state = inject(BookingStateService);
  readonly busy = signal(false);
  readonly error = signal(false);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  advance(): void {
    this.busy.set(true);
    this.error.set(false);
    this.http.post('/api/quote', this.state.payload()).subscribe({
      next: () => void this.router.navigateByUrl('/booking/step-3'),
      error: () => { this.busy.set(false); this.error.set(true); },
    });
  }
}
