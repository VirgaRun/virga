# 0016. Old previews are removed by the hourly clean-up, only where a project asks

Status: Accepted (2027-01-02)

## Context

Every push makes a preview deployment, and nothing removed them. They take storage, and each holds a hostname record, which makes project-wide changes (such as password protection, decision record 0015) cost more over time. Removing a deployment is not reversible, so it must never happen to someone who did not ask for it.

## Decision

- A project has an optional number of days to keep previews. It is off by default.
- The hourly clean-up (decision record 0011) removes ready deployments of such a project that are older than that, at most 50 a run, oldest first.
- It never removes the deployment production serves, and never a deployment whose target was production. Earlier production deployments therefore stay available for rollback.
- Removal uses the same steps as removing a deployment by hand: stop serving, delete the row together with its file counts, delete the file list. The files themselves go a day later if nothing else uses them.
- Only a full team token can change the setting.

## Consequences

- A preview that was promoted to production and later replaced is a preview by target, so it is removed once old. Rolling back to it is then not possible. Deployments made as production are unaffected.
- Age is counted from when the deployment was created, not from when it was last visited.
- Turning the setting on removes everything already older than the limit within the next runs. The dashboard asks first.
- There is no server-wide default yet; an operator who wants one sets it per project.
