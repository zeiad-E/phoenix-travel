import * as settingsService from '../../services/settings.service.js';
import { publicSettingsView } from '../../views/settings.view.js';

// GET /settings/public
export async function getPublic(req, res) {
  const settings = await settingsService.getAll();
  res.json(publicSettingsView(settings, req.lang));
}
