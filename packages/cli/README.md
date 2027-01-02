# virga

The command line for [Virga](https://virga.run), an open-source deployment platform that runs on your own Cloudflare account.

```sh
npm install -g virga

virga login --api https://virga.example.com
virga --prod
```

It deploys a folder of static files to your Virga server and prints the address. Coming from Vercel, the commands are the ones you know (`virga`, `virga --prod`, `virga ls`, `virga promote`, `virga rollback`, `virga domains`), and your existing `vercel.json` is read as it is.

- [CLI reference](https://virga.run/docs/cli/)
- [Migrate from Vercel](https://virga.run/docs/migrate-from-vercel/)
- [Deploy from GitHub](https://virga.run/docs/deploy-from-github/)
- [Source and issues](https://github.com/VirgaRun/virga)

Needs Node.js 22 or newer. Licensed AGPL-3.0-only.
