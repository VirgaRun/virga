# 0006. AGPL-3.0, with contributions under the DCO

Status: Accepted (2027-01-01)

## Context

Virga is open source and will also be offered as a hosted service. The licence should let anyone run and change it, while making sure that improvements made by others who offer it as a service come back. The project also needs to know that contributors have the right to submit what they submit.

## Decision

- The public repository is licensed AGPL-3.0-only.
- Contributions are accepted under the Developer Certificate of Origin. Every commit carries a `Signed-off-by` line, and CI checks it.
- Dependencies must have a licence compatible with AGPL-3.0. CI checks production dependencies against an allowlist and keeps `THIRD_PARTY_NOTICES.md` current.

## Consequences

- No contributor licence agreement is needed to contribute.
- The DCO does not give the project the right to relicense contributions. The hosted service therefore has to comply with the AGPL for any contributed code it runs: code in the private repository that is combined with the core must either stay a separate work or be offered under the AGPL. If that becomes too restrictive, the answer is a contributor licence agreement, by a new record, before the affected contributions are merged.
