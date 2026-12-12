# Build SolidJS client

Status: draft / 0.1.0

Use typed REST and WebSocket transport. Never embed bot secrets; isolate remote content and render message text as text. Store credentials in secure cookies where possible. Reconnect from persisted cursor, deduplicate events, and display disconnected state. Initial target: server discovery and login, community list, channels, text chat.

## Acceptance criteria

- Component follows the versioned protocol and fails closed on unsupported versions.
- Unit and integration tests cover invalid inputs and authorization failures.
- Cross-instance behavior is verified with independent authorities before claiming compatibility.
- No secrets in Git; document known limitations and deployment requirements.
