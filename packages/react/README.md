# @octolo/js-overlay-react

React integration for `@octolo/js-overlay`. It exposes the context menu and
discovery APIs; dialogs, popovers, toasts and spotlights stay on the core
package.

## Context menu

`useContextMenu` creates one menu for the component lifetime.
`ContextMenuTrigger` attaches that menu to a host element:

```jsx
import { ContextMenuTrigger, useContextMenu } from "@octolo/js-overlay-react";

const items = [{ label: "Open" }, { label: "Rename" }];

export function FileMenu() {
  const menu = useContextMenu();
  return (
    <ContextMenuTrigger items={items} options={{ closeOnOutside: true }}>
      Right-click here
    </ContextMenuTrigger>
  );
}
```

Import `@octolo/js-overlay/base.css` and an optional theme from the host app.

## Discovery

`useContextMenuDiscovery` and `useTooltipDiscovery` bind the core discovery
managers to a root element and destroy them on unmount. Targets use
`data-jso-menu` and `data-jso-tooltip`.
