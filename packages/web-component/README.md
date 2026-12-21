# @octolo/js-overlay-web-component

Custom element wrapper for `@octolo/js-overlay`. `<js-overlay>` opens a
context menu; other overlay primitives stay on the core package.

```html
<script type="module">
  import "@octolo/js-overlay-web-component";
  import "@octolo/js-overlay/base.css";
</script>

<js-overlay>
  Right-click here
</js-overlay>
```

```js
const host = document.querySelector("js-overlay");
host.items = [{ label: "Open" }, { label: "Rename" }];
host.openEvents = ["contextmenu"];
```

The element accepts `items`, `data`, `options` and `openEvents`. `open(event)`
and `close()` control the menu directly. Disconnecting the element destroys
the menu.
