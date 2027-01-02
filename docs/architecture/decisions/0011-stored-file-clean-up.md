# 0011. Count the deployments that use a file; collect files nothing uses

Status: Accepted (2027-01-02)

## Context

Uploaded files are stored once per team and shared by every deployment that contains them (record 0003). Removing a deployment or a project left its files in storage for ever.

Deleting a shared file is dangerous: a mistake takes a file away from a live site, and nobody notices until a visitor gets an error. The database (D1) and the file store (R2) cannot change in one transaction, so every order of operations has a moment where the two disagree.

## Decision

- Each file record has a count of the deployments that use it. A deployment has a flag saying whether it has been counted.
- The count changes only inside one database transaction together with the fact that justifies it: the flag being set when a deployment is finalized, or the deployment's row being deleted. Repeating either after a failure changes nothing.
- Finalizing counts the deployment before it becomes reachable, and the transaction fails as a whole unless every file is present. The client is told which files are missing, uploads them and finalizes again.
- A file whose count is zero is kept for 24 hours. Starting a deployment that lists it restarts the 24 hours, so a file that was reported "already uploaded" cannot disappear before that deployment finishes.
- An hourly run collects files past that time in two steps. First, in one transaction, the file's record is deleted and a tombstone is written; from then on the file counts as not uploaded. Then the object is deleted from storage and the time is written to the tombstone.
- While a tombstone has no deletion time, or one that is not safely before the moment an upload began, that upload is refused with 503 and the client tries again a few seconds later. This is what stops a late deletion from removing a freshly uploaded copy.
- The same run counts deployments made before counting existed, and collects nothing for a team until all of its deployments are counted. It also removes deployments that were started more than 24 hours ago and never finished.

## Alternatives considered

- **A row per deployment per file.** Simple and cannot drift, but grows by the size of the site on every deploy; a large site deployed often would fill the database.
- **Reading every file list and sweeping what none mentions.** No counts to keep right, but one storage read per deployment on every run, which does not fit Cloudflare's per-request limits for a team with many deployments.
- **Deleting the object as soon as the count reaches zero.** Races with a deployment that was just told the file is already uploaded.

## Consequences

- Storage shrinks about a day after deployments are removed.
- Finalize and removal each add a few database statements. File hashes are passed as JSON, 5,000 per statement, so a deployment of the maximum size needs about ten.
- If a deployment's file list cannot be read when it is removed, the counts stay too high. That wastes space and never deletes anything in use.
- If an older deployment's file list cannot be found when it is to be counted, it stays uncounted and nothing is collected for its team until that deployment is removed. The run logs which deployment it is.
- A deployment that takes more than 24 hours between start and finalize is removed and must be started again.
- An upload can be refused for a few seconds when it coincides with the collection of the same file. The CLI waits and retries.
- If an hourly run stops between its two steps, uploads of the affected files are refused until the next run finishes the job.
