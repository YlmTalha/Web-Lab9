// models/toJSON.js — one shared toJSON transform for every schema:
// exposes _id as a string "id" and hides _id, __v and passwordHash
// (tüm şemalar için ortak toJSON dönüşümü: _id'yi "id" olarak gösterir; _id, __v ve passwordHash'i gizler)
export function toJSONTransform(doc, ret) {
  ret.id = String(ret._id);
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash; // never sent to a client, even by accident (yanlışlıkla bile client'a gitmez)
  return ret;
}
