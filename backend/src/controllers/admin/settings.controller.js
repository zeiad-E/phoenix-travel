import * as settingsService from '../../services/settings.service.js';
import { adminSettingsView } from '../../views/settings.view.js';

// GET /admin/settings
export async function list(_req, res) {
  res.json(adminSettingsView(await settingsService.getAll()));
}

// PUT /admin/settings
export async function update(req, res) {
  res.json(adminSettingsView(await settingsService.update(req.valid.body)));
}
