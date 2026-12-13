import { provideHttpClient, withInterceptors, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, type Routes } from '@angular/router';
import { of } from 'rxjs';
import { BookingShell } from './shell';
import { trips, confirmation } from './fixtures';

const routes: Routes = [
  { path: 'booking/step-1', loadComponent: () => import('./step-1').then(m => m.TripStep) },
  { path: 'booking/step-2', loadComponent: () => import('./step-2').then(m => m.TravellerStep) },
  { path: 'booking/step-3', loadComponent: () => import('./step-3').then(m => m.ExtrasStep) },
  { path: 'booking/step-4', loadComponent: () => import('./step-4').then(m => m.ReviewStep) },
  { path: '', pathMatch: 'full', redirectTo: 'booking/step-1' },
];

const replay = new URLSearchParams(location.search).get('replay') === '1';
const mockApi: HttpInterceptorFn = (request, next) => {
  if (replay) return next(request);
  if (request.method === 'GET' && request.url === '/api/trips')
    return of(new HttpResponse({ body: trips }));
  if (request.method === 'POST' && request.url === '/api/quote')
    return of(new HttpResponse({ body: { accepted: true } }));
  if (request.method === 'POST' && request.url === '/api/confirm')
    return of(new HttpResponse({ body: confirmation }));
  return next(request);
};

bootstrapApplication(BookingShell, {
  providers: [provideRouter(routes), provideHttpClient(withInterceptors([mockApi]))],
}).catch(error => console.error(error));
