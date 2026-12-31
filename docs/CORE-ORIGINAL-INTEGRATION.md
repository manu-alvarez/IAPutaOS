# IAProd OS — original Orb / truthful Core

The existing React/Vite Orb, original quick actions, mobile drawer, public Free/BYOK flow, local image capture, repository inspection, and configured local owner mode are preserved. Public status uses only the existing public assist status endpoint and shows the actual public model list; no query is sent on page load. Owner-scoped status is discovered only at the canonical msbross.me origin through the existing first-party owner session. An anonymous/expired session retains the public workflow without login or new keys. The personal route has automatic task profiles (general/technical/simple), shared strict Free gateway eligibility, cloud first and local fallback only after definite pre-dispatch failure. Explicit consent precedes transmission; no automatic retry after POST, no private text automatically forwarded to public. Voice can capture a single final utterance and consult the personal route after explicit user action, using browser recognition and available local TTS. This is not a continuous WebRTC conversation or a privileged tool.

## Existing capabilities and boundaries

| Capability | Verified/staged | Boundary |
|---|---|---|
| Public text | Existing public Worker status enables IAProd and returns actual model IDs. | Visitor verification and provider quota required; no account keys in browser. |
| Personal text | Separate owner status/assist API staged, no credential in browser; existing owner session and grant. | Authenticated only; no generic tool dispatch. |
| Voice | Browser dictation and local speech synthesis; personal one-utterance path staged. | Explicit mic/provider consent; device support; no claim of WebRTC. |
| Vision / screen | Original local camera and screen capture + file preview, own-key zero-price vision analysis. | Manual captured frames, not a continuous vision stream or remote device. |
| OpenDive | Existing isolated browser pilot public link; status was enabled. Exact local voice command can open its own route. | Its own verification/allowed destinations and quotas; not Mac control. |
| GitHub | Original read-only metadata and commit-pinned ZIP. | No edits, arbitrary URL or execution. |
| Legacy Core | Existing original backend has verified fixed health endpoint. Owner status can return only the boolean health. | Keep loopback; do not proxy old generic voice/text/vision/clear-memory or tool dispatcher. |
| Gmail, Outlook, Calendar, Drive | Original implementations exist, account/permissions not reverified. | A typed owner connector per read operation, no automatically read mail or full-token proxy. |
| Terminal and computer | Original unrestricted Python execution and script approval tool exist. | Never expose raw shell, arbitrary code or self-approved script execution to a model. |
| WebRTC live voice/vision | Existing LiveKit projects independent; IAProd uses turn-based audio/browser recognition. | Dedicated IAProd agent identity, explicit mic/camera, Free entitlement verified, scoped tokens and never reuse restaurant/coach prompt or private account token. |

## Native connector follow-up

Typed owner API only, existing first-party owner session, per-action capabilities and strict schema. `system.status` may report booleans from exact health endpoints, `storage.summary` may return aggregate bytes, `service.status` may report allowlisted logical service names; no arbitrary commands, filenames, histories, host addresses or credentials. `mail.list` and `calendar.list` require separately verified owner's account, least-privilege delegated scopes, bounded dates/counts, explicit user request, no private content sent to a cloud model without specific consent. Draft/send, mailbox mutations, file edits, service restart and app launch require clear exact user confirmation before server action; the model cannot approve its own proposal. `browser.open` launches only original isolated OpenDive interface and retains its own session protections. Remote computer control requires dedicated audited desktop integration (read-only shared screen before scoped input); no anonymous machine control.

The legacy backend contains a fail-open authentication branch when its key is missing and an unrestricted `execute_python` path. Its local runtime data and memory are untouched. Do not mount that backend behind public ingress or route free text to it. The staged strict owner bridge uses a separate token and scope; the public interface never receives that token. No real inference, microphone, mail, command execution or private data accesses occurred during synthetic QA.
