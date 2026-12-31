# IAProd WebRTC TURN tooling — staged, not active (2026-12-31)

The VPS has no installed Docker/Podman/umoci/coturn/lego. No global installation has been made. No DNS, certificate issuance, firewall change, user, public listener or systemd unit has been activated.

## Verified artifacts

Durable, root-owned directories under `/srv/iaprod-voice/tooling/`:

- `coturn-4.19.2-r0-debian-amd64`: OCI content from official `coturn/coturn:4.19.2-r0-debian`, 46 MB. Index SHA256 `ccdbc51e6f072130b0fc9eebda21f8d026d0a25581746c52557e887818011a3f`; Linux/amd64 image SHA256 `2c2a2854c5fc6151c0512a172664a2083b5e1365b32e07b99886d3340cbcd9d0`. Index, manifest, config and four layers all individually SHA256-checked against the digest and bounded lengths. No container started.
- `lego/usr/bin/lego`: extracted only from signed Ubuntu apt metadata, package 4.9.1-4 amd64, SHA256 `47fb1bc24141fbd2ce33d7c48598029b1acd0ad364c07ecdedce6e5dee800ff0`. Cloudflare DNS-01 and manual DNS-01 providers verified with dnshelp; no credential or issuance operation.
- `umoci/usr/bin/umoci`: extracted only from signed Ubuntu apt metadata, package 0.4.7+ds-4 amd64, SHA256 `fa84af91f6ca20630bf1aa83392423a59b54ff5e95bcab9ba3aff13d5ef666b2`. Used rootless in temporary directory to unpack the digest-verified OCI image. No global package installation.
- Actual executable `/usr/bin/turnserver --version` reported 4.19.2 in a network-isolated temporary chroot, as unprivileged 65534:65534; help verified peer IP allow/deny, REST secret authentication, min/max UDP port, allocation quotas and bandwidth caps. Temporary rootfs removed. No listener.

Ubuntu's apt candidate coturn 4.6.1-2build2 was deliberately not downloaded: known advisories cannot be certified patched (Ubuntu Resolute marked Needs evaluation):
https://ubuntu.com/security/CVE-2026-68554
https://ubuntu.com/security/CVE-2026-73216
Official current image and release: https://github.com/coturn/coturn/releases
Coturn 4.18+ changed the default DTLS handling and removed `no-dtls`, `no-cli` and `drop-invalid-packets`; remove these old flags from the 4.6.1 candidate template and do not enable DTLS/CLI/web-admin. Verify current version semantics including plain TCP disabled with TLS/TCP still active, and no unexpected listener families. The old service unit ExecStart references the distro executable and is NOT valid for the staged OCI image. Generate a dedicated systemd RootDirectory deployment with isolated rootfs and only the necessary writable runtime dir and credential paths or a verified dedicated OCI runtime, not a global Docker daemon. Dry-run systemd verification and actual isolated fresh network/no public listeners first. The distinct TURN non-login system UID remains mandatory for nft egress scoping; no end-user account.

## Remaining production guards
1. Confirm actual Contabo provider firewall assignment/rules or that no provider firewall is assigned. Avoid replacing or globally attaching a firewall. Provider portal HTTP 403 in cloud browser: do not bypass access denial. DNS authority is Cloudflare Free; turn-iaprod record absent. No DNS-write OAuth scope in current Wrangler credential. Use authorized manual DNS controls or narrowly scoped dedicated DNS:Edit and Zone:Read token, never global key. 
2. Only then activate DNS-only A turn-iaprod.msbross.me to verified VPS IPv4 and use free Let's Encrypt DNS-01. No paid plan, no new end-user credentials. Restrict exact DNS record/TXT and verify certificate trust before listeners. 
3. Scope firewall only UDP3478, TCP5349 and same-host UDP20000–20040 after validating provider behavior. Only permit own verified public IPv4 as relay peer and strictly bound UDP range, no private/loopback/IPv6 multicast relay, no public API port 18120. Set short-lived TURN REST auth independently and enforce session, quota and bandwidth limits. Verify rollout and rollback as in PRODUCTION-PLAN.md and SSH-SIGNALING-ADDENDUM.md. Real client Safari remote test still required, no user audio recorded.

This tooling is preparation only; zero network exposure, no live inference, no cost.
