import webpush from 'web-push';
import { deletePushSubscription, getPushSubscriptions } from './blobDatabase';

export function isPushConfigured() {
  return Boolean(
    process.env.WEB_PUSH_PUBLIC_KEY &&
    process.env.WEB_PUSH_PRIVATE_KEY &&
    process.env.WEB_PUSH_SUBJECT
  );
}

export async function sendReservationPush(reservation) {
  if (!isPushConfigured()) return;

  webpush.setVapidDetails(
    process.env.WEB_PUSH_SUBJECT,
    process.env.WEB_PUSH_PUBLIC_KEY,
    process.env.WEB_PUSH_PRIVATE_KEY
  );

  const subscriptions = await getPushSubscriptions();
  const payload = JSON.stringify({
    title: 'Nová rezervace',
    body: `${reservation.jmeno} – ${reservation.datum} v ${reservation.cas}`,
    url: '/admin/dashboard',
  });

  const results = await Promise.allSettled(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(subscription, payload);
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await deletePushSubscription(subscription.endpoint);
        return;
      }
      throw error;
    }
  }));
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}
