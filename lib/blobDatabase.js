import { createHash, randomUUID } from 'crypto';
import { del, get, list, put } from '@vercel/blob';

const RESERVATIONS_PREFIX = 'reservation-records/';
const PUSH_SUBSCRIPTIONS_PREFIX = 'push-subscriptions/';
const SLOTS_PREFIX = 'reservation-slots/';
const PRICE_LIST_PATH = 'cenik.json';

function assertBlobConfigured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('Chybí proměnná prostředí BLOB_READ_WRITE_TOKEN');
  }
}

function slotPath(date, time) {
  return `${SLOTS_PREFIX}${date}_${time.replace(':', '-')}.json`;
}

function reservationPath(id) {
  if (!/^[\w-]{1,80}$/.test(id)) {
    throw new Error('Neplatné ID rezervace');
  }
  return `${RESERVATIONS_PREFIX}${id}.json`;
}

function pushSubscriptionPath(endpoint) {
  const id = createHash('sha256').update(endpoint).digest('hex');
  return `${PUSH_SUBSCRIPTIONS_PREFIX}${id}.json`;
}

async function readJson(pathname) {
  assertBlobConfigured();
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result) return null;

  const text = await new Response(result.stream).text();
  return { value: JSON.parse(text), etag: result.blob.etag };
}

async function writeJson(pathname, value, allowOverwrite) {
  assertBlobConfigured();
  return put(pathname, JSON.stringify(value), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite,
    contentType: 'application/json; charset=utf-8',
    cacheControlMaxAge: 60,
  });
}

async function listPathnames(prefix) {
  assertBlobConfigured();
  const pathnames = [];
  let cursor;

  do {
    const page = await list({ prefix, limit: 1000, cursor });
    pathnames.push(...page.blobs.map((blob) => blob.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return pathnames;
}

function isActive(reservation) {
  return reservation.status === 'pending' || reservation.status === 'approved';
}

async function acquireSlot(reservation) {
  const pathname = slotPath(reservation.datum, reservation.cas);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await readJson(pathname);
    if (existing) {
      const currentReservation = await readReservation(existing.value.reservationId);
      if (currentReservation &&
          isActive(currentReservation.value) &&
          currentReservation.value.datum === reservation.datum &&
          currentReservation.value.cas === reservation.cas) {
        return false;
      }
      if (!currentReservation && Date.now() - existing.value.createdAt < 60_000) return false;

      try {
        await del(pathname, { ifMatch: existing.etag });
      } catch (error) {
        if (error.name !== 'BlobPreconditionFailedError') throw error;
      }
      continue;
    }

    try {
      await writeJson(pathname, {
        reservationId: reservation.id,
        createdAt: Date.now(),
      }, false);
      return true;
    } catch (error) {
      const raced = await readJson(pathname);
      if (raced) return false;
      throw error;
    }
  }

  return false;
}

async function releaseSlot(reservation) {
  const pathname = slotPath(reservation.datum, reservation.cas);
  const existing = await readJson(pathname);
  if (!existing || existing.value.reservationId !== reservation.id) return;

  try {
    await del(pathname, { ifMatch: existing.etag });
  } catch (error) {
    if (error.name !== 'BlobPreconditionFailedError') throw error;
  }
}

async function readReservation(id) {
  const result = await readJson(reservationPath(id));
  if (!result) return null;
  return result;
}

export async function getReservations() {
  const paths = await listPathnames(RESERVATIONS_PREFIX);
  const records = await Promise.all(paths.map((path) => readJson(path)));
  return records
    .filter(Boolean)
    .map(({ value }) => value)
    .sort((a, b) => `${a.datum || ''} ${a.cas || ''}`.localeCompare(`${b.datum || ''} ${b.cas || ''}`));
}

export async function getReservationsForDate(date) {
  const reservations = await getReservations();
  return reservations
    .filter((reservation) => reservation.datum === date && isActive(reservation))
    .map(({ cas }) => ({ cas }));
}

export async function getOccupiedDateRanges() {
  const reservations = await getReservations();
  return reservations
    .filter(isActive)
    .map((reservation) => ({
      datum: reservation.datum,
      datum_konec: reservation.datum_konec || reservation.datum,
      cas: reservation.cas,
      cas_konec: reservation.cas_konec,
    }));
}

export async function getPushSubscriptions() {
  const paths = await listPathnames(PUSH_SUBSCRIPTIONS_PREFIX);
  const records = await Promise.all(paths.map((path) => readJson(path)));
  return records.filter(Boolean).map(({ value }) => value);
}

export async function savePushSubscription(subscription) {
  await writeJson(pushSubscriptionPath(subscription.endpoint), subscription, true);
}

export async function deletePushSubscription(endpoint) {
  const pathname = pushSubscriptionPath(endpoint);
  const existing = await readJson(pathname);
  if (!existing) return;
  await del(pathname, { ifMatch: existing.etag });
}

export async function createReservation(data) {
  const reservation = {
    ...data,
    id: randomUUID(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (!(await acquireSlot(reservation))) return null;

  try {
    await writeJson(reservationPath(reservation.id), reservation, false);
  } catch (error) {
    await releaseSlot(reservation);
    throw error;
  }

  return reservation;
}

export async function updateReservation(id, updates) {
  const current = await readReservation(id);
  if (!current) return null;

  const previous = current.value;
  const updated = {
    ...previous,
    ...updates,
    id,
    updatedAt: new Date().toISOString(),
  };
  const previousActive = isActive(previous);
  const updatedActive = isActive(updated);
  const slotChanged = previous.datum !== updated.datum || previous.cas !== updated.cas;
  const needsNewSlot = updatedActive && (!previousActive || slotChanged);

  if (needsNewSlot && !(await acquireSlot(updated))) {
    return { conflict: true };
  }

  try {
    await writeJson(reservationPath(id), updated, true);
  } catch (error) {
    if (needsNewSlot) await releaseSlot(updated);
    throw error;
  }

  if (previousActive && (!updatedActive || slotChanged)) {
    await releaseSlot(previous);
  }

  return { reservation: updated };
}

export async function deleteReservation(id) {
  const current = await readReservation(id);
  if (!current) return false;

  await del(reservationPath(id), { ifMatch: current.etag });
  if (isActive(current.value)) await releaseSlot(current.value);
  return true;
}

export async function getPriceList() {
  const result = await readJson(PRICE_LIST_PATH);
  return result?.value ?? null;
}

export async function savePriceList(priceList) {
  await writeJson(PRICE_LIST_PATH, priceList, true);
}
