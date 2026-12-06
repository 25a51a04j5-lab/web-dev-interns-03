const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const protectedRoutes = require('./routes/protectedRoutes');
const jobRoutes = require('./routes/jobRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const candidateRoutes = require('./routes/candidateRoutes');
const searchRoutes = require('./routes/searchRoutes');
const activityLogRoutes = require('./routes/activityLogRoutes');
const interviewRoutes = require('./routes/interviewRoutes');
const offerRoutes = require('./routes/offerRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const onboardingRoutes = require('./routes/onboardingRoutes');
const companyRoutes = require('./routes/companyRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
}));

app.use(helmet());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api', searchRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api', interviewRoutes);
app.use('/api', offerRoutes);
app.use('/api', onboardingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api', applicationRoutes);
app.use('/api', resumeRoutes);
app.use('/api', protectedRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
