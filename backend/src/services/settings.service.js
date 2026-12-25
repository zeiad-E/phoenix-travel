import * as settingsModel from '../models/setting.model.js';
import { transaction } from '../models/transaction.js';
import { SETTING_KEYS, SETTINGS } from '../validators/settings.validators.js';

// Every editable setting as { key: value }, with defaults for keys never saved.
export async function getAll() {
  const rows = await settingsModel.findMany(SETTING_KEYS);
  const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(SETTING_KEYS.map((key) => [key, stored[key] ?? SETTINGS[key].default]));
}

// Saves the given (already validated) settings together. A partial social object is merged
// into the saved one, so the dashboard can change one link without resending the others.
export async function update(changes) {
  const current = await getAll();
  await transaction(async (tx) => {
    for (const [key, value] of Object.entries(changes)) {
      const next = key === 'social' ? { ...current.social, ...value } : value;
      await settingsModel.upsert(key, next, tx);
    }
  });
  return getAll();
}
