// models/toJSON.js — one shared toJSON transform for every schema:
// exposes _id as a string "id" and hides _id and __v
export function toJSONTransform(doc, ret) {
  ret.id = String(ret._id);
  delete ret._id;
  delete ret.__v;
  return ret;
}
