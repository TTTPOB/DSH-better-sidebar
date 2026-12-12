# Agent Note: RC1 sidebar admission and browser module ownership

Status: implemented

## Problem

A workspace route can read or modify local files and cannot grant that authority to every connected Peer. The Access verifier also needs to close upgraded connections when the assertion expires. A browser plugin sharing React with the Host cannot load the Node implementation of Session Store or mount another sidebar over the phone interface.

## Decision

Every sidebar route requests WebServer authentication. The handler checks the supplied Peer for a live owner before reading the body, serving a chunk or upgrading a socket. The Host handles Origin, credentials and the expiry of all upgraded sockets. A missing or revoked Peer receives 401; a non-owner receives 403. The same plugin therefore uses the published WebServer API both with and without the optional Access verifier.

React 19, UI primitives and slots come from the Host module table. Tests execute the npm browser factories, including their lazy chunks, because the package roots supply empty Host plugins. Shared thread rendering helpers stay in the browser-safe view module. Session Store folds the log on the Host. The child keeps the original workspace in its header and stamps the current directory and execution host in a workspace-root change. Native app operations use the desktopFiles namespace; attachment reads send the full reference to the session namespace.

The public `sidechat` descriptor keeps its stored thread identifiers, preferences and callbacks, but its native page uses `better-sidechat`. The official `sidechat` kind opens a forked Session resource, not a page. While its guide card exists, the shipped guide owns the start page so its keyed entry can fork the selected Session. The catalog subscription restores the enhanced grid after removal. Disabling only the enhanced thread must not remove the official card. The `/side` command remains exclusively with the Host.

After each Session mounts, the plugin uses the public controller’s `tabsIn` and `closeIn` to retire only records with kind `sidechat` and content ID `sidebar://sidechat`. That page address does not identify a thread, so reopening it as an enhanced page could create an unrelated thread. Official resource addresses and other tab kinds stay open. Unmounted sessions wait for their own layout adoption; the plugin never edits the Host’s saved layouts.

## Alternatives considered

**Verify twice inside the plugin.** This requires private asynchronous methods absent from the published Connection service and repeats issuer and socket lifetime management.

**Mount the enhanced interface and hide it on phones.** Hidden registrations would still replace the Host’s file viewers and consume resources. Coarse pointers at widths up to 1023px skip activation before any service or CSS opt-in.

## Consequences

The optional Cloudflare policy belongs to the deployment. For an integration check, build this plugin, then run the following from a sibling Access-enabled DSH source checkout. The check uses an ephemeral loopback listener and generated keys, with no profile or external network access.

```sh
NODE_OPTIONS=--max-old-space-size=4096 fnm exec --using 24.22.3 node --import tsx/esm ../dsh-better-sidebar/scripts/check-access.mjs
```
