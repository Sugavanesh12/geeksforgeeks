import { test, checkpoint } from './booking';
import { bookingFlows } from './booking-flows';

test('add a bike space with the keyboard', async ({ page }) => {
  await bookingFlows['/booking/step-3'].run(page, checkpoint);
});
