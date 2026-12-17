import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString } from '../utils/validate.js';
import * as Categories from '../models/categories.js';

async function readName(body, id) {
  await validate(body, {
    name: (v) => (!isNonEmptyString(v) && 'Naam is verplicht')
      || (v.trim().length > 60 && 'Naam mag maximaal 60 tekens hebben'),
  });
  const name = body.name.trim();
  const existing = await Categories.findCategoryByName(name);
  if (existing && existing.id !== id) throw ApiError.validation({ name: 'Dit type buggy bestaat al' });
  return name;
}

async function getCategory(req) {
  const category = await Categories.findCategory(Number(req.params.id));
  if (!category) throw ApiError.notFound('Type buggy niet gevonden');
  return category;
}

export async function list(req, res) {
  res.json(await Categories.listCategories());
}

export async function create(req, res) {
  res.status(201).json(await Categories.createCategory(await readName(req.body)));
}

export async function update(req, res) {
  const { id } = await getCategory(req);
  res.json(await Categories.renameCategory(id, await readName(req.body, id)));
}

export async function remove(req, res) {
  const category = await getCategory(req);
  if (category.buggyCount > 0) {
    throw new ApiError('CONFLICT', 'Dit type buggy wordt nog door een buggy gebruikt');
  }
  await Categories.deleteCategory(category.id);
  res.status(204).end();
}
