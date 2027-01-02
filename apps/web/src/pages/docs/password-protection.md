---

layout: ../../layouts/Docs.astro
title: Password protection
description: Ask visitors for a password before they see a deployment.
---

A project can ask visitors for a password before it shows them anything. Use it to keep previews of unreleased work private, or to keep a whole site closed until launch.

## Turn it on

In the dashboard, open the project's **Settings** and find **Password Protection**. Or with the command line tool:

```sh
virga protect previews    # asks for the password
virga protect all
virga protect off
virga protect             # shows the current setting
```

In a script, give the password on standard input: `printf %s "$PASSWORD" | virga protect previews`.

| Setting    | Deployment addresses (`my-site--abc123…`) | Production address and custom domains |
| ---------- | ----------------------------------------- | ------------------------------------- |
| `previews` | Ask for the password                      | Open                                  |
| `all`      | Ask for the password                      | Ask for the password                  |
| `off`      | Open                                      | Open                                  |

The setting covers deployments you have already made as well as new ones. A change takes up to a minute to reach every address.

## What a visitor sees

A page asking for the password, on every address of the site, for every path. Nothing of the site is sent before the password is given, including files, redirects and anything a rewrite would fetch from another site.

After the right password, the visitor stays signed in on that address for seven days. Each address is signed in to separately.

Changing the password signs everyone out at once.

## Good to know

- There is one password per project, shared by everyone you give it to. For access per person, put the site behind your own sign-in, or wait for single sign-on on the [roadmap](/docs/roadmap/).
- The password is stored only as a salted, stretched key. Nobody can read it back, including you: if it is forgotten, set a new one.
- The password must be 8 to 200 characters. Choose a long one: anyone can try passwords against the form, and Virga does not yet limit how often.
- Pages behind the password are marked so that search engines do not index them.
- Automated checks that open a protected preview (an end-to-end test in CI, for example) must submit the form first: `POST /_virga/password` with a `password` field, then keep the cookie. A bypass header for automation is not available yet.
- A workflow deploying with a GitHub token cannot change this setting.
