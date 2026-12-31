---
title: Issue
sidebar: false
---

```js
import {publicCoordinationClient} from "../lib/api.js";
import {coordinationIssue} from "../components/coordination.js";
import {publicSiteHeader} from "../components/public-projects.js";
import {errorView} from "../components/ui.js";
```

```js
display(publicSiteHeader());
const params = new URLSearchParams(location.search);
const client = await publicCoordinationClient();
const result = await client.coordination.get({initiativeId: params.get("initiativeId"), signal: invalidation}).catch((error) => error);
```

```js
display(result instanceof Error ? errorView(result, () => location.reload()) : coordinationIssue(result, client, {
  projectId: params.get("projectId"), taskId: params.get("taskId")
}));
```
