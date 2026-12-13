# Direct subagent detection on session-list updates

A projection patch can replace the session index without changing a child's origin, parent or display title. These three summary fields determine direct membership, including the `Side: ` exclusion. An unchanged, defined `structureVersion` from the same list therefore rules out a first child without visiting either index. Comparing row counts or session IDs alone would miss reparenting and title changes. Hosts without the signal retain the original scan.

The comparison belongs to one mounted session. Switching sessions cancels its pending timer and discards its baseline, even when the list changes in the same render. The timer compares the original baseline with the live snapshot because a side thread can acquire its title after its origin. Live projection consumers still observe every update.

Verify with `pnpm test --maxWorkers=1 tests/subagent-detect.spec.ts tests/agent-opens-reconnect.spec.tsx`: equal versions skip both reads, an unversioned first child still triggers, and the mounted hook distinguishes a late side title from a real child after a switch.
