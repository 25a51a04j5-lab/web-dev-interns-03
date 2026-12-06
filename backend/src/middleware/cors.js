
function cors(req, res, next) {
  const origin = req.get('Origin');
  if (!origin) return next();

  const allowedOrigins = [
    ...(process.env.FRONTEND_URL || '').split(','),
    ...(process.env.FRONTEND_ORIGINS || '').split(',')
  ].map(value => value.trim()).filter(Boolean);

  if (!allowedOrigins.includes(origin)) {
    if (req.method === 'OPTIONS') {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Origin is not allowed' }
      });
    }
    return next();
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
}

module.exports = cors;
