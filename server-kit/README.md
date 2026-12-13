# Nitro Flow server kit

One VPS, one domain: n8n + the Nitro Flow PWA behind Caddy with automatic TLS.

```bash
scp -r server-kit root@YOUR_SERVER_IP:/opt/nitro-flow
ssh root@YOUR_SERVER_IP 'cd /opt/nitro-flow && sudo bash install.sh n8n.mydomain.com you@mydomain.com'
```

Routing: `/` → Nitro Flow PWA, `/api/v1/*` + `/rest/*` + `/webhook*` + `/ws` → n8n.
Same origin means the PWA needs no CORS configuration.

After install: create the owner account at `https://n8n.mydomain.com`, then
`Settings → n8n API → Create an API key` with scopes
`workflow:list/read/create/update/delete/activate/execute` and `execution:list/read`.

Backup: `docker run --rm -v nitro-flow_n8n_data:/data -v $PWD:/backup alpine tar czf /backup/n8n-backup.tgz -C /data .`
