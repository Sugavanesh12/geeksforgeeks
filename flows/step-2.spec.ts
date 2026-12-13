import { test, checkpoint } from './booking';
import { bookingFlows } from './booking-flows';

test('traveller count survives back navigation', async ({ page }) => {
  await bookingFlows['/booking/step-2'].run(page, checkpoint);
});
