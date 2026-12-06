import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

function PublicJobs() {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resume, setResume] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadJobs();
  }, []);

  async function loadJobs() {
    try {
      setLoading(true);
      setError('');
      const data = await api.get('/jobs');
      setJobs(data.jobs || data || []);
    } catch (err) {
      setError(err.message || 'Unable to load jobs.');
    } finally {
      setLoading(false);
    }
  }

  async function viewJob(id, openApplication = false) {
    try {
      setError('');
      setSuccess('');
      setResume(null);
      setCoverLetter('');
      const data = await api.get(`/jobs/${id}`);
      setSelectedJob({ ...(data.job || data), showApplication: openApplication });
    } catch (err) {
      setError(err.message || 'Unable to load job details.');
    }
  }

  async function submitApplication(event) {
    event.preventDefault();
    if (!resume) {
      setError('Please select your resume.');
      return;
    }

    try {
      setApplying(true);
      setError('');
      setSuccess('');

      const formData = new FormData();
      formData.append('resume', resume);
      await api.post('/candidates/me/resume', formData);

      await api.post(`/jobs/${selectedJob.id}/applications`, {
        coverLetter,
      });

      setSuccess('Application submitted successfully!');
      setSelectedJob(null);
      setResume(null);
      setCoverLetter('');
    } catch (err) {
      setError(err.message || 'Unable to submit your application.');
    } finally {
      setApplying(false);
    }
  }

  function formatDate(value) {
    if (!value) return 'Not specified';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
  }

  const filteredJobs = jobs.filter((job) => {
    const searchText = search.toLowerCase();
    return (
      job.title?.toLowerCase().includes(searchText) ||
      job.location?.toLowerCase().includes(searchText) ||
      job.employmentType?.toLowerCase().includes(searchText)
    );
  });

  if (selectedJob) {
    return (
      <div className="public-jobs-page">
        <button className="secondary-button" onClick={() => setSelectedJob(null)}>
          Back to jobs
        </button>
        <section className="panel" style={{ marginTop: 20 }}>
          <p className="eyebrow">{selectedJob.employmentType || 'JOB OPENING'}</p>
          <h1>{selectedJob.title}</h1>
          <p>Location: {selectedJob.location || 'Not specified'}</p>
          <p>Deadline: {formatDate(selectedJob.closesAt)}</p>
          <div className="public-job-section">
            <h2>About this role</h2>
            <p>{selectedJob.description || 'No description provided.'}</p>
          </div>
          <div className="public-job-section">
            <h2>Requirements</h2>
            <p>{selectedJob.requirements || 'No specific requirements provided.'}</p>
          </div>

          {selectedJob.showApplication && (
            <form onSubmit={submitApplication} className="panel" style={{ marginTop: 24 }}>
              <h2>Apply for {selectedJob.title}</h2>
              <p className="muted">Your application is linked to this job automatically.</p>
              <label htmlFor="application-resume">Upload resume (PDF, maximum 5 MB)</label>
              <input
                id="application-resume"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => setResume(event.target.files?.[0] || null)}
                required
              />
              <label htmlFor="application-cover-letter">Cover letter</label>
              <textarea
                id="application-cover-letter"
                value={coverLetter}
                onChange={(event) => setCoverLetter(event.target.value)}
                maxLength={10000}
                rows={6}
                placeholder="Tell us why you are a good fit for this role..."
              />
              <button className="primary-button" type="submit" disabled={applying}>
                {applying ? 'Submitting...' : 'Submit application'}
              </button>
            </form>
          )}
        </section>
        {error && <div className="hr-alert error">{error}</div>}
        {success && <div className="hr-alert success">{success}</div>}
      </div>
    );
  }

  return (
    <div className="public-jobs-page">
      <div className="public-jobs-heading">
        <div>
          <p className="eyebrow">CAREER OPPORTUNITIES</p>
          <h1>Explore Jobs</h1>
          <p className="muted">Find an opportunity that matches your skills.</p>
        </div>
        <button className="primary-button" onClick={loadJobs}>Refresh jobs</button>
      </div>

      <section className="public-job-search panel">
        <input
          type="search"
          placeholder="Search by job title, location or employment type..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </section>

      {error && <div className="hr-alert error">{error}</div>}
      {success && <div className="hr-alert success">{success}</div>}

      {loading ? (
        <p className="muted">Loading available jobs...</p>
      ) : filteredJobs.length === 0 ? (
        <section className="panel empty-state">No published jobs found.</section>
      ) : (
        <div className="public-job-grid">
          {filteredJobs.map((job) => (
            <article className="panel public-job-card" key={job.id}>
              <p className="eyebrow">{job.employmentType || 'JOB OPENING'}</p>
              <h2>{job.title}</h2>
              <p className="public-job-location">
                <span>Location:</span> {job.location || 'Not specified'}
              </p>
              <p className="public-job-description">
                {job.description || 'No description provided.'}
              </p>
              <p className="muted">Deadline: {formatDate(job.closesAt)}</p>
              <button className="secondary-button" onClick={() => viewJob(job.id)}>
                View details
              </button>
              <button
                className="primary-button"
                style={{ marginLeft: 8 }}
                onClick={() => viewJob(job.id, true)}
              >
                Apply
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default PublicJobs;
