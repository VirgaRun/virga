# 0014. The MCP server is a thin layer over the HTTP API

Status: Accepted (2027-01-02)

## Context

AI agents are a normal way to operate a hosting platform now. The Model Context Protocol (MCP) is how an agent is given tools. We want an agent to be able to work with a Virga server, without a second, separately secured way into it.

## Decision

- The API serves MCP at `POST /v1/mcp` on the control host, using the streamable HTTP transport in its simplest form: one JSON-RPC message per request, answered with JSON. There are no sessions and no server stream; `GET` and `DELETE` answer 405, as the protocol allows.
- The caller sends an access token as a bearer token, the same kind the CLI uses. There is no OAuth flow yet.
- Every tool is carried out by calling the server's own HTTP routes in-process, with the caller's token. The MCP layer holds no database access and no permission logic. A tool can therefore do exactly what the token may do over the API: team scoping, the allowlist for workflow tokens and the preview-only rule apply unchanged.
- A refusal by the API comes back as a tool result marked as an error, with the API's message, so the agent can read it and correct itself. An unexpected failure says only that it happened.
- Tools that delete are annotated as destructive, so clients can ask the person first. Tools never return environment variable values.
- `deploy_site` accepts files inline, up to 200 files and 2 MB. Anything larger belongs to the CLI, which uploads files one at a time.
- A request with an `Origin` header from another site is refused.
- The protocol is implemented directly (about 100 lines) instead of with the SDK, which expects a Node-style server and a session store. The tests drive it with the official client library, which keeps it honest.

## Consequences

- One set of rules. A new API route needs no second review to be safe as a tool.
- Each tool call costs the API's usual work plus a little JSON. A deploy of 200 files is 200 in-process uploads within one request; the limits keep that inside a Worker's budget.
- No sessions means no server-to-client requests (sampling, elicitation) and no progress notifications. Nothing here needs them yet.
- A token for the whole team is a lot to hand to an agent. Narrower tokens (one project, read-only) are the next step, and the design needs nothing new for them: the API enforces the scope.
- Clients that only speak OAuth to remote servers cannot connect until that is added.
