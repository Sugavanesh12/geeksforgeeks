import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { BookingStateService } from './booking-state';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <header><div class="brand"><span class="mark" aria-hidden="true">W</span> Wayline Rail</div><span>Rail reservations</span></header>
    <main>
      <nav aria-label="Booking progress"><ol>
        @for (label of steps; track label; let i = $index) {
          <li [class.current]="current() === i" [attr.aria-current]="current() === i ? 'step' : null">
            <span class="number">{{ i + 1 }}</span>{{ label }}
          </li>
        }
      </ol></nav>
      <div class="layout">
        <section class="form-panel"><router-outlet (activate)="onStep()" /></section>
        <aside aria-label="Booking summary">
          <p class="eyebrow">Journey summary</p><h2>{{ state.trip().name }}</h2>
          <p class="stations">{{ state.trip().origin }} <span aria-hidden="true">→</span> {{ state.trip().destination }}</p>
          <dl><dt>Departure</dt><dd>{{ state.trip().date }}</dd>
          <dt>Travellers</dt><dd>{{ state.travellers() }}</dd>
          <dt>Bike space</dt><dd>{{ state.hasBike() ? 'Included' : 'None' }}</dd></dl>
          <div class="ticket-total"><span>Booking total</span><strong>£{{ state.total() }}</strong></div>
        </aside>
      </div>
    </main>`,
})
export class BookingShell {
  readonly steps = ['Trip', 'Travellers', 'Extras', 'Review'];
  readonly state = inject(BookingStateService);
  readonly current = signal(0);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  onStep(): void {
    requestAnimationFrame(() => {
      this.current.set(Number(this.router.url.match(/step-(\d)/)?.[1] ?? 1) - 1);
      this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus();
    });
  }
}
