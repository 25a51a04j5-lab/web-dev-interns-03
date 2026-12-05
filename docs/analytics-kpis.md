# Hiring analytics KPI definitions

The analytics overview is available to authenticated Admin and HR users and is scoped to the
company on their account. The selected range is `30d`, `90d`, or `12m`; it defaults to `30d`.
The 30- and 90-day ranges include today and the preceding 29 or 89 days. The 12-month range
starts on the first day of the current month and includes the preceding 11 calendar months.

| KPI | Definition |
|---|---|
| Active jobs | Jobs in `PUBLISHED` status at the time of the request. This is a current snapshot, not range-limited. |
| Applications | Applications submitted in the selected range. |
| Interviews | Non-cancelled interviews scheduled in the selected range. |
| Pending offers | Offers in `ISSUED` status that were created in the selected range. |
| Offer acceptance rate | Accepted offers divided by accepted plus declined offers created in the selected range. Draft and issued offers are not part of the denominator. The result is `0%` when there are no responses. |
| Average time to hire | Mean whole-day difference between application submission and acceptance, for offers accepted in the selected range. It is `null` when the range has no accepted offers. |
| Pipeline | Current application stage counts for applications submitted in the selected range. The stages include rejected and withdrawn applications. |
| Application trend | Daily buckets for `30d`, Monday-starting weekly buckets for `90d`, and monthly buckets for `12m`. Empty buckets are returned with a count of zero. |
| Top jobs | Up to five jobs ranked by applications submitted in the selected range. Jobs with no applications may appear after jobs with applications. |

All dates use UTC boundaries. These measures are intended for operational overview, not audited
financial or hiring-compliance reporting.
