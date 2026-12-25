import { createHmac, randomBytes } from 'node:crypto';
import { config } from '../config/env.js';
import * as reviewModel from '../models/review.model.js';
import { notFound } from '../utils/httpError.js';
import { pageArgs } from '../utils/pagination.js';
import { invalid } from './catalog.helpers.js';

// Reviews: anyone may send one, and nothing is public until an admin approves it (REV-02).

const reviewNotFound = () => notFound('REVIEW_NOT_FOUND', 'This review does not exist.');

// The sender's IP is kept only as a keyed hash: it shows that two reviews came from the same
// place, but the address cannot be worked out without the server's secret. The prefix keeps this
// use of the secret apart from signing tokens. Outside production the secret may be missing; a
// random one then lasts until the restart.
const ipSecret = config.jwtAccessSecret ?? randomBytes(32);
const hashIp = (ip) => createHmac('sha256', ipSecret).update(`review-ip:${ip}`).digest('hex');

export async function submit(body, ip) {
  if (body.itemId && !(await reviewModel.visibleItems([body.itemId])).has(body.itemId)) {
    throw invalid([{ path: 'body.itemId', message: 'no item with this id' }]);
  }
  return reviewModel.create({ ...body, ipHash: hashIp(ip) });
}

// A review keeps its place in the list when its item or category is hidden, but no longer names it.
export async function listPublic({ featured, page, pageSize }) {
  const [rows, total] = await reviewModel.listApproved({ featured, ...pageArgs({ page, pageSize }) });
  const items = await reviewModel.visibleItems(rows.map((row) => row.itemId).filter(Boolean));
  const data = rows.map((row) => {
    const item = items.get(row.itemId) ?? null;
    return { ...row, item, category: item?.category ?? (row.category?.active ? row.category : null) };
  });
  return { data, meta: { page, pageSize, total } };
}

// The average has one decimal, and is null while there are no reviews.
export async function summary() {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let count = 0;
  let stars = 0;
  for (const { rating, _count } of await reviewModel.countApprovedByRating()) {
    distribution[rating] = _count;
    count += _count;
    stars += rating * _count;
  }
  return { average: count ? Math.round((stars / count) * 10) / 10 : null, count, distribution };
}

export async function listForAdmin({ status, page, pageSize }) {
  const [data, total] = await reviewModel.listForAdmin({ status, ...pageArgs({ page, pageSize }) });
  return { data, meta: { page, pageSize, total } };
}

// moderatedAt and repliedAt move only when the decision or the reply really changes, so saving a
// form with untouched fields keeps them. Back to PENDING means "not decided yet".
export async function update(id, changes) {
  const current = await reviewModel.findById(id);
  if (!current) throw reviewNotFound();

  const data = { ...changes };
  if (changes.status !== undefined && changes.status !== current.status) {
    data.moderatedAt = changes.status === 'PENDING' ? null : new Date();
  }
  if (changes.reply !== undefined && changes.reply !== current.reply) {
    data.repliedAt = changes.reply === null ? null : new Date();
  }
  return reviewModel.update(id, data);
}

export async function remove(id) {
  if (!(await reviewModel.findById(id))) throw reviewNotFound();
  await reviewModel.remove(id);
}
