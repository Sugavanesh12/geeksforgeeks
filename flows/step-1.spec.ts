import { test, checkpoint } from './booking';
import { bookingFlows } from './booking-flows';

test('choose a scheduled trip with the keyboard', async ({ page }) => {
  await bookingFlows['/booking/step-1'].run(page, checkpoint);
});
