# 0003. Files are content-addressed per team

Status: Accepted (2027-01-01)

## Context

Files are stored by SHA-256 so that a repeat deploy uploads only what changed. Storing each hash once for the whole install would save more space, but it turns a hash into a capability: a team could list the hash of a file it has never seen, be told it is "already uploaded", and have it served on its own site.

## Decision

Blobs are stored at `blobs/<teamId>/<sha256>`, and the record of which hashes exist is per team. A team must upload a file's bytes itself before it can deploy it. The API hashes every upload and rejects a mismatch.

## Consequences

- Knowing a hash gives no access to another team's file. A test covers this.
- The same file uploaded by two teams is stored twice.
- Deleting a team's data is a prefix delete.
