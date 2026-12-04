// middleware/logger.js — logs every request when its response has finished
// (her isteği, yanıtı bittiğinde loglar)
// It logs only method, URL, status and duration: never the body or the Authorization header,
// because they can contain passwords and tokens.
// (Sadece metot, URL, durum kodu ve süreyi yazar; gövdeyi veya Authorization header'ını asla yazmaz,
//  çünkü şifre ve token içerebilirler.)
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
  next();
}
