# Preferred signaling refinement after durable staging

**Do not expose TCP18120 at all.** This addendum supersedes the tailnet-bind signalling option in PRODUCTION-PLAN.md. Public media remains only restricted TURN. This is a staged plan, not activated.

## Verified existing access (read-only)

- Existing Mac→VPS SSH alias works without new credentials with explicit `BatchMode=yes`, `StrictHostKeyChecking=yes`, and the existing user known_hosts (exit 0 on harmless `true`). Alias defaults to permissive host checking, so the explicit stricter option is mandatory. Its preexisting configured local/remote/dynamic forward count is zero. Mac loopback TCP18121 was free. VPS sshd allows TCP forwarding, GatewayPorts=no, PermitOpen=any; no changes to sshd were made.
- Existing private network still works, but no need to bind the new signal service to it. Keep VPS media signalling `127.0.0.1:18120`. No provider/hypervisor or OS inbound allowance for 18120. The existing Mac owner bridge calls a **fixed** loopback-only Mac endpoint `127.0.0.1:18121/voice/`, forwarded to VPS `127.0.0.1:18120` using the existing authenticated SSH connection. No new application login or VPN on iPhone/Android. New bridge token remains separate server-to-server credential, never a user credential.
- No known existing public app DNS (msbross.me, api.msbross.me, manuelalvarez.dev, Nikolina hostname) resolves to the VPS's direct public IPv4. No relevant Let's Encrypt certificate found on VPS; port443 had no listener. Existing Cloudflare edge proxy TLS certificates do not provide a direct browser-trusted TURN/TLS keypair on VPS. TURN cannot ride the normal HTTP tunnel. Need new exact DNS-only A and public CA cert for turn-iaprod.msbross.me.
- Cloudflare authoritative DNS verified; no A record for turn-iaprod. No ACME tools identified in VPS. DNS-01 LetsEncrypt certificate issuance/renewal can use existing narrowly scoped authorization if available, or require approving a scoped zone token/manual TXT; do not assume public DNS or TLS is already available. No provider account login performed. Provider firewall association still requires read-only review of existing profile/allowances before any change.

## Exact staged implementation option

Use existing SSH host identity, no new SSH key or server auth change; run a dedicated local forwarding-only process on Mac:
```sh
/usr/bin/ssh -N -T -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile="$HOME/.ssh/known_hosts" -o ForwardAgent=no \
  -o ControlMaster=no -o ControlPath=none -o PermitLocalCommand=no \
  -o ExitOnForwardFailure=yes -o ConnectTimeout=8 \
  -o ServerAliveInterval=20 -o ServerAliveCountMax=3 \
  -L 127.0.0.1:18121:127.0.0.1:18120 vps
```
No connection forwarding from arbitrary host/URL/port, no local GatewayPorts, no reverse forward. Existing credential is already authorized for SSH; this use does not grant more host rights. Current sshd PermitOpen=any is not server-side per-key restriction, so the tunnel is strictly fixed in the client and the owner bridge has no user-controlled destination. A separately restricted non-login SSH key would be optional additional hardening, not necessary to start this exact existing workflow; do not create one now.

The source patch `owner_bridge-loopback.patch` is an alternative, **not applied to deployed owner bridge or durable verified source**. It hardcodes port18121/IPv4 loopback; caller config must set port18121. Test it using mock transport first, preserving owner cookie/origin scopes. No changes to unrelated existing SSH forwards, routes, or agents. A future dedicated Mac LaunchAgent can persist exactly this command without altering SSH config; install only upon approved TURN/owner activation. No tunnel is open now.

VPS voice config remains loopback bind. During production, allow only localhost, existing strict text Gateway private 100.100.1.10/32, and verified public TURN IPv4/32 in the media service's systemd IPAddressAllow; no client private tailnet IP needed. Replace proposed nft 18120 rules with **iif lo TCP18120 accept, all other TCP18120 drop**. Keep coturn rules and relay scope unchanged, except no private signalling opened. On Mac ensure bind 127.0.0.1 not 0.0.0.0; check no other port occupied and service logs contain no tokens/SDP.

Future validation: start dedicated tunnel, verify exact local listener, confirm remote loopback service responds only through it, and from Mac owner gateway exact origin/cookie test (anonymous denied, valid owner status GET no inference). Verify public/Tailscale direct connection to TCP18120 unavailable, existing Gateway and unrelated services unchanged. Stop tunnel if endpoint fails; do not switch to arbitrary private targets or new user login.

## Single approval required before external changes

**Autorizar únicamente TURN propio turn-iaprod.msbross.me**: DNS-only A hacia IPv4 existente, certificado gratuito Let's Encrypt DNS-01, público solo UDP3478/TCP5349 y relay UDP20000–20040 restringido al mismo VPS, con señalización por túnel SSH loopback existente (TCP18120 nunca abierto), sin nuevas cuentas, planes de pago ni cambios globales de firewall. Revisar proveedor, preservar reglas y abortar si no puede acotarse. Esta autorización no incluye exponer herramientas del host, datos, terminal o agentes de otras apps.

Public direct TURN necessarily discloses the VPS IPv4 and bypasses Cloudflare HTTP protection; this is precisely why the relay/auth/firewall scope is explicit and must be approved. No paid Spectrum/Cloudflare TURN workaround; no reliance on Nikolina's voice quota.

References: Let's Encrypt challenge types https://letsencrypt.org/docs/challenge-types/ ; Cloudflare non-HTTP DNS-only https://developers.cloudflare.com/dns/proxy-status/use-cases/ ; Cloudflare origin CA trust limitation https://developers.cloudflare.com/dns/proxy-status/enforce-dns-only/ ; Contabo firewall https://docs.contabo.com/docs/network-services/firewall/ .
