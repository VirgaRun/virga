---

layout: ../../layouts/Docs.astro
title: Use Virga from an AI agent
description: Connect an AI agent to your Virga server over the Model Context Protocol.
---

Every Virga server has a [Model Context Protocol](https://modelcontextprotocol.io) endpoint, so an AI agent can look at your projects, deploy a small site, promote or roll back, and manage domains and environment variables.

The address is your server's address followed by `/v1/mcp`. The agent signs in with an access token, which you create on the dashboard's **Tokens** page.

## Connect

In Claude Code:

```sh
claude mcp add --transport http virga https://app.example.com/v1/mcp \
  --header "Authorization: Bearer $VIRGA_TOKEN"
```

In a client configured with a JSON file:

```json
{
  "mcpServers": {
    "virga": {
      "type": "http",
      "url": "https://app.example.com/v1/mcp",
      "headers": { "Authorization": "Bearer <your token>" }
    }
  }
}
```

The server uses the streamable HTTP transport. It does not need sessions or a server stream, so any client that supports that transport works.

## What an agent can do

| Tool                                          | What it does                                                        |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `whoami`                                      | The team and user the token belongs to                              |
| `list_projects`, `get_project`                | Projects, their deployments, domains and connected repositories     |
| `create_project`, `remove_project`            | Create an empty project; remove one with everything in it           |
| `deploy_site`                                 | Deploy a small static site given as files, and return its address   |
| `get_deployment`                              | A deployment's status and address                                   |
| `promote_deployment`                          | Make a deployment the production one; this is also how to roll back |
| `remove_deployment`                           | Remove one deployment                                               |
| `add_domain`, `remove_domain`                 | Custom domains of a project                                         |
| `list_env`, `set_env`, `remove_env`           | Environment variables. Values can be set, and are never returned    |
| `set_protection`                              | Ask visitors for a password, on previews or on every address        |
| `set_retention`                               | Remove old preview deployments automatically                        |
| `connect_repository`, `disconnect_repository` | Let a GitHub repository's workflows deploy without a stored token   |

`deploy_site` takes at most 200 files and 2 MB in all. It is for a site the agent writes itself. For a real project, have the agent build it and run the [command line tool](/docs/cli/), which has no such limit.

## What to know before you connect one

- **The agent can do what the token can do.** Each tool is carried out through the same API the CLI uses, with your token, so nothing is reachable through the agent that the token could not already reach. A token has access to the whole team.
- **Some tools cannot be undone.** `remove_project`, `remove_deployment`, `remove_domain`, `remove_env` and `disconnect_repository` are marked as destructive, and clients that support it ask you before running them. Keep that confirmation on.
- **Secrets stay put.** The tools never return the value of an environment variable. A value you ask the agent to set does pass through the agent.
- **Revoke the token** in the dashboard when you are done; the agent loses access at once.

To install Virga itself with an agent, see [Set up with an AI agent](/docs/agent-setup/).
