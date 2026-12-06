// middleware/validateId.js — checks the :id route parameter before the route runs
// (route çalışmadan önce :id parametresini kontrol eder)
import mongoose from 'mongoose';

// A malformed id is the client's mistake → 400. A well-formed id that matches nothing is a 404,
// which the route itself decides after the query.
// (Bozuk id istemcinin hatasıdır → 400. Düzgün ama bir şeye karşılık gelmeyen id'ye route 404 verir.)
export function validateId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: `Invalid id "${req.params.id}": must be a 24-character hex ObjectId` });
  }
  next();
}
