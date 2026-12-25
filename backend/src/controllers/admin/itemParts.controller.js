import * as parts from '../../services/itemParts.service.js';
import { adminBlockView, adminPriceRuleView, adminRouteView, adminSlotView } from '../../views/item.view.js';

// The same five handlers for each kind of part: list and add under /admin/items/:id/<part>,
// edit and delete under /admin/<part>/:id.
function handlers(key, view, { list, create, update, remove }) {
  return {
    list: async (req, res) => res.json({ data: (await list(req.valid.params.id)).map(view) }),
    create: async (req, res) => res.status(201).json({ [key]: view(await create(req.valid.params.id, req.valid.body)) }),
    update: async (req, res) => res.json({ [key]: view(await update(req.valid.params.id, req.valid.body)) }),
    remove: async (req, res) => {
      await remove(req.valid.params.id);
      res.status(204).end();
    },
  };
}

export const routes = handlers('route', adminRouteView, {
  list: parts.listRoutes,
  create: parts.createRoute,
  update: parts.updateRoute,
  remove: parts.removeRoute,
});

export const slots = handlers('slot', adminSlotView, {
  list: parts.listSlots,
  create: parts.createSlot,
  update: parts.updateSlot,
  remove: parts.removeSlot,
});

export const priceRules = handlers('priceRule', adminPriceRuleView, {
  list: parts.listPriceRules,
  create: parts.createPriceRule,
  update: parts.updatePriceRule,
  remove: parts.removePriceRule,
});

export const blocks = handlers('block', adminBlockView, {
  list: parts.listBlocks,
  create: parts.createBlock,
  update: parts.updateBlock,
  remove: parts.removeBlock,
});
