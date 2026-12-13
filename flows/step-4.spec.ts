import { test, checkpoint } from './booking';
import { bookingFlows } from './booking-flows';

test('confirm the reviewed total', async ({ page }) => {
  await bookingFlows['/booking/step-4'].run(page, checkpoint);
});
