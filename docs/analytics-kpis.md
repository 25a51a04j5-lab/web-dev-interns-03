# Hiring analytics KPI definitions

The analytics overview is available to authenticated Admin and HR users and is scoped to the
company on their account. The selected range is `30d`, `90d`, or `12m`; it defaults to `30d`.
The 30- and 90-day ranges include today and the preceding 29 or 89 days. The 12-month range
starts on the first day of the current month and includes the preceding 11 calendar months.
The optional `jobId` filter selects a company job. The optional `jobStatus` filter accepts
`ALL`, `DRAFT`, `PUBLISHED`, `CLOSED`, or `ARCHIVED`; it filters application-related metrics
by the job's current status. All job options returned for the filter are company-scoped.

| KPI | Definition |
|---|---|
| Active jobs | Jobs in `PUBLISHED` status at the time of the request. This is a current snapshot, not range-limited. |
| Applications | Applications submitted in the selected range. |
| Interviews | Non-cancelled interviews scheduled in the selected range. |
| Pending offers | Offers in `ISSUED` status that were created in the selected range. |
| Offer acceptance rate | Accepted offers divided by accepted plus declined offers created in the selected range. Draft and issued offers are not part of the denominator. The result is `0%` when there are no responses. |
| Average time to hire | Mean whole-day difference between application submission and acceptance, for offers accepted in the selected range. It is `null` when the range has no accepted offers. |
| Pipeline | Current application stage counts for applications submitted in the selected range. The stages include rejected and withdrawn applications. |
| Stage conversion | Counts distinct applications from the selected application cohort whose stage history shows they reached each core stage (`APPLIED` through `OFFERED`). Each rate is reached-at-stage divided by reached-at-previous-stage; the first stage is 100% when the cohort is non-empty. |
| Offer outcomes | Counts current offer statuses (`DRAFT`, `ISSUED`, `ACCEPTED`, `DECLINED`) for offers created in the selected range. |
| Application trend | Daily buckets for `30d`, Monday-starting weekly buckets for `90d`, and monthly buckets for `12m`. Empty buckets are returned with a count of zero. |
| Top jobs | Up to five jobs ranked by applications submitted in the selected range. Jobs with no applications may appear after jobs with applications. |

The published-jobs summary is a current snapshot, not restricted by the reporting period or
job-status filter. When a single job is selected, it reflects that job only. Offer outcome
status and acceptance metrics use offer creation date, while average time-to-hire uses offer
acceptance date. All date windows use UTC boundaries.

These measures are intended for operational overview, not audited financial or
hiring-compliance reporting.
