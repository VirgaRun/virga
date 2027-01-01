# 0007. The OpenAPI document is the API contract

Status: Accepted (2027-01-01)

## Context

The CLI, the dashboard and other people's scripts all depend on the HTTP API. Hand-written reference pages drift from the code.

## Decision

The API is described by an OpenAPI 3.1 document in `apps/api/src/openapi.ts`, served at `GET /v1/openapi.json`. A test compares it with the routes the API actually registers and fails if either has something the other lacks. A route and its description change in the same pull request.

## Consequences

- A new or removed endpoint cannot ship undocumented.
- The test checks that routes and paths match, not that response bodies match their schemas. Schema validation of responses in tests, and a client generated from the document, are the next steps.
