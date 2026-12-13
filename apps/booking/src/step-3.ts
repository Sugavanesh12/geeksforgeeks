import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { BookingStateService } from './booking-state';
import { bikeFee } from './fixtures';

@Component({
  imports: [RouterLink, MatButtonModule, MatCheckboxModule],
  template: `
    <p class="eyebrow">Step 3 of 4</p><h1 tabindex="-1">Travel extras</h1>
    <mat-checkbox [checked]="state.hasBike()" (change)="state.setBike($event.checked)">
      Reserve a bike space
    </mat-checkbox>
    <p>£{{ fee }} per booking. One space covers the whole journey.</p>
    <div class="actions"><a mat-button routerLink="../step-2">Back</a>
    <a mat-flat-button routerLink="../step-4">Review booking</a></div>
  `,
})
export class ExtrasStep {
  readonly state = inject(BookingStateService);
  readonly fee = bikeFee;
}
