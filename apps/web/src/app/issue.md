---
title: Issue
---

```js
import {apiClient} from "../lib/api.js";
import {coordinationIssue} from "../components/coordination.js";
import {errorView, workspaceTopNav} from "../components/ui.js";
```

```js
display(workspaceTopNav());
const params = new URLSearchParams(location.search);
const client = await apiClient();
const result = await client.coordination.get({initiativeId: params.get("initiativeId") || undefined, signal: invalidation}).catch((error) => error);
```

```js
display(result instanceof Error ? errorView(result, () => location.reload()) : coordinationIssue(result, client, {
  projectId: params.get("projectId"), taskId: params.get("taskId"), onSaved: () => location.reload()
}));
```
