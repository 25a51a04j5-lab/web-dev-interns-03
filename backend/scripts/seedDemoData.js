const bcrypt = require('bcryptjs');
const db = require('../src/config/database');
const users = require('../src/repositories/userRepository');
const candidates = require('../src/repositories/candidateRepository');
const jobs = require('../src/repositories/jobRepository');
const applications = require('../src/repositories/applicationRepository');
const interviews = require('../src/repositories/interviewRepository');
const offers = require('../src/repositories/offerRepository');
const notifications = require('../src/repositories/notificationRepository');

const COMPANY_ID = 1;
const PASSWORD = process.env.DEMO_SEED_PASSWORD;
if (process.env.NODE_ENV === 'production') {
  throw new Error('Demo seed data must never be applied in production.');
}
if (!PASSWORD) throw new Error('Set DEMO_SEED_PASSWORD before running the seed script.');

async function getOrCreateUser(name, email, role, companyId) {
  let user = await users.findByEmail(email);
  if (user) {
    if (user.role !== role || Number(user.companyId) !== Number(companyId)) {
      throw new Error(`Existing seed account has unexpected role/company: ${email}`);
    }
    return user;
  }
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  return users.create({ name, email, role, companyId, passwordHash });
}

async function main() {
  const company = await db.query('SELECT id FROM companies WHERE id = ?', [COMPANY_ID]);
  if (!company.rows.length) throw new Error('Demo company ID 1 does not exist.');

  const hr = await getOrCreateUser('Demo HR', 'seed.hr@qveto.test', 'HR', COMPANY_ID);
  const candidate1 = await getOrCreateUser('Demo Candidate One', 'seed.candidate1@qveto.test', 'CANDIDATE', null);
  const candidate2 = await getOrCreateUser('Demo Candidate Two', 'seed.candidate2@qveto.test', 'CANDIDATE', null);

  await candidates.createOrUpdate(candidate1.id, {
    headline: 'Frontend Developer',
    location: 'Chennai',
    skills: ['HTML', 'CSS', 'JavaScript', 'React'],
    experienceYears: 1
  });
  await candidates.createOrUpdate(candidate2.id, {
    headline: 'Backend Developer',
    location: 'Coimbatore',
    skills: ['Node.js', 'Express', 'MongoDB'],
    experienceYears: 1
  });

  const existingJobs = await jobs.list({ includeUnpublished: true, companyId: COMPANY_ID });
  let job = existingJobs.find(item => item.title === 'Demo Software Developer');
  if (!job) {
    job = await jobs.create({
      companyId: COMPANY_ID,
      createdBy: hr.id,
      title: 'Demo Software Developer',
      description: 'Synthetic recruitment dataset job for QA testing.',
      requirements: 'JavaScript, React, Node.js',
      location: 'Chennai',
      employmentType: 'FULL_TIME',
      closesAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    });
  }
  if (job.status !== 'PUBLISHED') job = await jobs.setStatus(job.id, 'PUBLISHED');

  const application1 = await applications.findByJobAndCandidate(job.id, candidate1.id)
    || await applications.create({
      jobId: job.id,
      candidateId: candidate1.id,
      coverLetter: 'Synthetic QA candidate application one.'
    });

  const application2 = await applications.findByJobAndCandidate(job.id, candidate2.id)
    || await applications.create({
      jobId: job.id,
      candidateId: candidate2.id,
      coverLetter: 'Synthetic QA candidate application two.'
    });

  let interview = (await interviews.findByApplicationId(application1.id))[0];
  if (!interview) {
    interview = await interviews.create({
      applicationId: application1.id,
      scheduledBy: hr.id,
      interviewerId: hr.id,
      scheduledAt: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 19).replace('T', ' '),
      durationMinutes: 45,
      meetingUrl: 'https://example.com/demo-interview',
      notes: 'Synthetic interview record for QA.'
    });
  }

  let offer = (await offers.findByApplicationId(application1.id))[0];
  if (!offer) {
    offer = await offers.create({
      applicationId: application1.id,
      createdBy: hr.id,
      salary: 600000,
      currency: 'INR',
      joiningDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
      expiresAt: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
      details: { type: 'Synthetic QA offer', workMode: 'Hybrid' }
    });
  }
  if (offer.status === 'DRAFT') {
    offer = await offers.updateStatus(offer.id, 'ISSUED');
  }

  for (const candidate of [candidate1, candidate2]) {
    const existing = await notifications.list({ recipientId: candidate.id });
    if (!existing.some(event => event.event_type === 'DEMO_QA_DATA')) {
      await notifications.create({
        recipientId: candidate.id,
        eventType: 'DEMO_QA_DATA',
        payload: { message: 'Synthetic notification created for QA testing.' }
      });
    }
  }

  console.log('\nSynthetic seed data ready:');
  console.log({
    companyId: COMPANY_ID,
    hrUserId: hr.id,
    candidateIds: [candidate1.id, candidate2.id],
    jobId: job.id,
    applicationIds: [application1.id, application2.id],
    interviewId: interview.id,
    offerId: offer.id,
    offerStatus: offer.status
  });
}

main()
  .catch(error => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
