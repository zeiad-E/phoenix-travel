import * as hotelModel from '../models/hotel.model.js';
import { conflict, notFound } from '../utils/httpError.js';
import { isUniqueViolation, slugForNew, slugTaken } from './catalog.helpers.js';

// Hotels (HTL-00): each has room types, which are items of a STOCK category.

const hotelNotFound = () => notFound('HOTEL_NOT_FOUND', 'This hotel does not exist.');

export const listPublic = () => hotelModel.listPublic();

export async function getPublic(slug) {
  const hotel = await hotelModel.findPublicBySlug(slug);
  if (!hotel) throw hotelNotFound();
  return hotel;
}

export const listAll = () => hotelModel.listAll();

export async function get(id) {
  const hotel = await hotelModel.findById(id);
  if (!hotel) throw hotelNotFound();
  return hotel;
}

const saving = async (write) => {
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err)) throw slugTaken();
    throw err;
  }
};

export async function create(body) {
  const slug = await slugForNew({ requested: body.slug, name: body.name, slugsStartingWith: hotelModel.slugsStartingWith });
  return saving(() => hotelModel.create({ ...body, slug }));
}

export async function update(id, changes) {
  const current = await get(id);
  if (changes.slug && changes.slug !== current.slug && (await hotelModel.slugsStartingWith(changes.slug)).has(changes.slug)) {
    throw slugTaken();
  }
  return saving(() => hotelModel.update(id, changes));
}

// A hotel with room types (archived ones included) cannot be deleted; hide it instead.
export async function remove(id) {
  await get(id);
  if ((await hotelModel.countItems(id)) > 0) {
    throw conflict('HOTEL_NOT_EMPTY', 'This hotel still has room types. Delete them first, or hide the hotel.');
  }
  await hotelModel.remove(id);
}
