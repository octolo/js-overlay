(() => {
  const recipes = {
    "mini-chat": {
      title: "Mini chat",
      summary: "A Crisp-style launcher opens a modal conversation composed from overlay surfaces.",
      parts: [
        "Dialog for the conversation",
        "Message bubbles in a scrolling block",
        "Hover card on the support agent",
        "Dropdown menu and alert dialog for conversation actions",
        "Tooltip on Send, toast when a reply arrives after close"
      ]
    },
    "command-palette": {
      title: "Command palette",
      summary: "A modal search dialog filters actions and runs them with overlay feedback.",
      parts: [
        "Dialog for the palette",
        "Rows as command results",
        "Toast and snackbar after an action",
        "Keyboard open with Control or Meta + K"
      ]
    },
    inbox: {
      title: "Inbox",
      summary: "A drawer lists messages. Opening, deleting and undoing reuse modal and notification overlays.",
      parts: [
        "Drawer for the mailbox",
        "Dialog to read a message",
        "Alert dialog before delete",
        "Snackbar to undo, toast for a simulated incoming message"
      ]
    },
    "guided-tour": {
      title: "Guided tour",
      summary: "Spotlights walk through the playground and point at the next control.",
      parts: [
        "Spotlight for each step",
        "Tooltip on the start button",
        "Click the highlighted control to continue",
        "Toast when the tour finishes"
      ]
    },
    "gallery-comments": {
      title: "Gallery comments",
      summary: "A lightbox shows the image. Comments open in a popover owned by the dialog layer.",
      parts: [
        "Lightbox for the image",
        "Popover for the comment thread",
        "Toast after posting a comment"
      ]
    }
  };

  const galleryImage = `data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 420'>" +
    "<rect width='640' height='420' fill='#1f4968'/>" +
    "<circle cx='500' cy='90' r='48' fill='#f5c46b'/>" +
    "<path d='M0 320 180 130l120 130 90-100 250 260H0Z' fill='#79a98b'/>" +
    "</svg>"
  )}`;

  function overlayLook(demoShell) {
    const options = typeof demoShell.getBuilderOptions === "function"
      ? demoShell.getBuilderOptions()
      : {};
    return {
      theme: options.theme ?? "default",
      ...(options.size ? { size: options.size } : {}),
      ...(options.radius ? { radius: options.radius } : {}),
      ...(options.colorScheme ? { colorScheme: options.colorScheme } : {}),
      ...(options.itemStyle ? { itemStyle: options.itemStyle } : {})
    };
  }

  function button(label, attributes = {}) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
    return element;
  }

  function iconButton(label, icon, attributes = {}) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "jso-action";
    element.setAttribute("aria-label", label);
    element.title = label;
    const glyph = document.createElement("span");
    glyph.className = "jso-icon";
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = icon;
    element.append(glyph);
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
    return element;
  }

  function sourceFor(example, look) {
    const sources = {
      "mini-chat": [
        `const look = ${JSON.stringify(look)};`,
        "const launcher = document.createElement(\"button\");",
        "launcher.type = \"button\";",
        "launcher.className = \"demo-diverse-launcher\";",
        "launcher.setAttribute(\"aria-label\", \"Open support chat\");",
        "launcher.textContent = \"💬\";",
        "host.append(launcher);",
        "const messages = JSOverlay.createBlock([], { grow: true, scroll: true });",
        "const header = JSOverlay.createContentRow({",
        "  label: \"Maya\", detail: \"Support · usually replies in a few minutes\", icon: \"♙\",",
        "  border: \"bottom\",",
        "  inlineActions: [",
        "    { name: \"more\", label: \"Conversation actions\", icon: \"⋯\" },",
        "    { name: \"close\", label: \"Close chat\", icon: \"×\" }",
        "  ]",
        "});",
        "const composer = document.createElement(\"form\");",
        "composer.className = \"demo-diverse-composer\";",
        "composer.innerHTML = '<textarea name=\"message\" rows=\"1\" placeholder=\"Write a message\"></textarea><button type=\"submit\" class=\"jso-action\" aria-label=\"Send message\">➤</button>';",
        "const shell = JSOverlay.createBlock([header, messages, composer]);",
        "const dialog = JSOverlay.createDialog(shell, { label: \"Support chat\", closeOnBackdrop: true, ...look });",
        "dialog.element.classList.add(\"demo-diverse-chat\");",
        "dialog.element.style.setProperty(\"--jso-dialog-width\", \"24rem\");",
        "launcher.addEventListener(\"click\", () => dialog.open());",
        "return () => { dialog.destroy(); shell.destroy(); launcher.remove(); };"
      ],
      "command-palette": [
        "const trigger = document.createElement(\"button\");",
        "trigger.type = \"button\";",
        "trigger.textContent = \"Open command palette\";",
        "host.append(trigger);",
        "const search = document.createElement(\"input\");",
        "search.type = \"search\";",
        "search.placeholder = \"Filter commands\";",
        "const results = JSOverlay.createBlock([]);",
        "const shell = JSOverlay.createBlock([search, results]);",
        "shell.classList.add(\"demo-diverse-palette\");",
        "const dialog = JSOverlay.createDialog(shell, { label: \"Command palette\", closeOnBackdrop: true });",
        "trigger.addEventListener(\"click\", () => dialog.open());",
        "return () => { dialog.destroy(); shell.destroy(); };"
      ],
      inbox: [
        "const trigger = document.createElement(\"button\");",
        "trigger.type = \"button\";",
        "trigger.textContent = \"Open inbox\";",
        "host.append(trigger);",
        "const list = JSOverlay.createBlock([]);",
        "const drawer = JSOverlay.createDrawer(list, { label: \"Inbox\", side: \"right\" });",
        "trigger.addEventListener(\"click\", () => drawer.open());",
        "return () => { drawer.destroy(); list.destroy(); };"
      ],
      "guided-tour": [
        "const start = document.createElement(\"button\");",
        "start.type = \"button\";",
        "start.textContent = \"Start tour\";",
        "host.append(start);",
        "start.addEventListener(\"click\", () => {",
        "  JSOverlay.createSpotlight(start, {",
        "    label: \"Start here\",",
        "    detail: \"The tour highlights one control at a time.\"",
        "  }, { duration: 0, backdrop: \"darken\" });",
        "});",
        "return () => start.remove();"
      ],
      "gallery-comments": [
        "const thumb = document.createElement(\"button\");",
        "thumb.type = \"button\";",
        "thumb.textContent = \"Open landscape\";",
        "host.append(thumb);",
        "const image = document.createElement(\"img\");",
        "image.alt = \"Illustrated mountain landscape\";",
        "const comments = JSOverlay.createContentRow({ label: \"Comments\", icon: \"💬\" });",
        "const shell = JSOverlay.createBlock([image, comments]);",
        "const lightbox = JSOverlay.createLightbox(shell, { label: \"Landscape preview\" });",
        "thumb.addEventListener(\"click\", () => lightbox.open());",
        "return () => { lightbox.destroy(); shell.destroy(); };"
      ]
    };
    return sources[example];
  }

  function mountMiniChat(host, demoShell) {
    const api = globalThis.JSOverlay;
    const look = overlayLook(demoShell);
    const stage = document.createElement("div");
    stage.className = "demo-diverse-stage";
    const intro = document.createElement("p");
    intro.textContent = "Use the launcher to open a modal support chat.";
    const launcher = button("💬", {
      class: "demo-diverse-launcher",
      "aria-label": "Open support chat"
    });
    stage.append(intro);
    host.append(stage, launcher);

    const messages = api.createBlock([], { grow: true, scroll: true });
    messages.classList.add("demo-diverse-messages");
    const header = api.createContentRow({
      label: "Maya",
      detail: "Support · usually replies in a few minutes",
      icon: "♙",
      border: "bottom",
      inlineActions: [
        { name: "more", label: "Conversation actions", icon: "⋯" },
        { name: "close", label: "Close chat", icon: "×" }
      ]
    });
    const composer = document.createElement("form");
    composer.className = "demo-diverse-composer";
    const field = document.createElement("textarea");
    field.name = "message";
    field.rows = 1;
    field.placeholder = "Write a message";
    field.setAttribute("aria-label", "Message");
    const send = iconButton("Send message", "➤");
    send.type = "submit";
    composer.append(field, send);
    const shell = api.createBlock([header, messages, composer]);
    const dialog = api.createDialog(shell, {
      label: "Support chat",
      closeOnBackdrop: true,
      ...look
    });
    dialog.element.classList.add("demo-diverse-chat");
    dialog.element.style.setProperty("--jso-dialog-width", "24rem");

    const profile = api.createContentRow({
      label: "Maya Chen",
      detail: "Helps with overlay composition and billing.",
      icon: "♙"
    });
    const hover = api.createHoverCard(header, profile, {
      label: "Support agent",
      ...look
    });
    const more = header.querySelector('[data-jso-action="more"]');
    const confirmHost = button("Confirm end conversation");
    confirmHost.hidden = true;
    document.body.append(confirmHost);
    const confirm = api.createAlertDialog(confirmHost, {
      title: "End this conversation?",
      description: "The current messages stay in this demo until you refresh.",
      cancelLabel: "Keep chatting",
      confirmLabel: "End conversation",
      onConfirm() {
        messages.replaceChildren();
        appendMessage("Maya", "Conversation closed. Write again whenever you need help.");
        dialog.close();
      },
      ...look
    });
    const menu = api.createDropdownMenu(more, [
      {
        label: "Copy transcript",
        icon: "⧉",
        action() {
          const transcript = [...messages.querySelectorAll(".demo-diverse-bubble")]
            .map((node) => node.textContent)
            .join("\n");
          navigator.clipboard?.writeText(transcript).catch(() => {});
          api.createToast({ label: "Transcript copied", icon: "✓" }, {
            duration: 2500, ...look
          });
        }
      },
      {
        label: "End conversation",
        icon: "×",
        danger: true,
        action() { confirm.open(); }
      }
    ], look);
    const tooltip = api.createTooltip(send, "Send the message", look);

    let replyTimer = 0;
    let replyToast;

    function appendMessage(author, text) {
      const bubble = document.createElement("div");
      bubble.className = "demo-diverse-bubble";
      if (author === "You") bubble.dataset.self = "";
      bubble.textContent = text;
      bubble.title = author;
      messages.append(bubble);
      messages.scrollTop = messages.scrollHeight;
    }

    function sendMessage() {
      const text = field.value.trim();
      if (!text) return;
      appendMessage("You", text);
      field.value = "";
      window.clearTimeout(replyTimer);
      replyTimer = window.setTimeout(() => {
        const reply = `Thanks, I received: ${text}`;
        appendMessage("Maya", reply);
        if (dialog.isOpen()) return;
        replyToast?.destroy();
        replyToast = api.createToast({
          label: "Maya replied",
          detail: reply,
          icon: "💬",
          inlineActions: [{
            name: "open",
            label: "Open chat",
            icon: "↗",
            closeOnActivate: true,
            action() { dialog.open(); }
          }]
        }, { duration: 6000, position: "bottom-left", ...look });
      }, 700);
    }

    appendMessage("Maya", "Hi, I can help you try this overlay chat.");
    launcher.addEventListener("click", () => dialog.open());
    composer.addEventListener("submit", (event) => {
      event.preventDefault();
      sendMessage();
    });
    field.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.shiftKey) return;
      event.preventDefault();
      sendMessage();
    });
    header.addEventListener("jso:row-action", (event) => {
      if (event.detail?.name === "close") dialog.close();
    });

    return () => {
      window.clearTimeout(replyTimer);
      replyToast?.destroy();
      confirm.destroy();
      tooltip.destroy();
      menu.destroy();
      hover.destroy();
      dialog.destroy();
      profile.destroy();
      shell.destroy();
      confirmHost.remove();
      launcher.remove();
      stage.remove();
    };
  }

  function mountCommandPalette(host, demoShell) {
    const api = globalThis.JSOverlay;
    const look = overlayLook(demoShell);
    const stage = document.createElement("div");
    stage.className = "demo-diverse-stage";
    const intro = document.createElement("p");
    intro.textContent = "Open the palette, filter a command, then run it.";
    const trigger = button("Open command palette");
    stage.append(intro, trigger);
    host.append(stage);

    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Filter commands";
    search.setAttribute("aria-label", "Filter commands");
    const results = api.createBlock([]);
    const shell = api.createBlock([search, results]);
    shell.classList.add("demo-diverse-palette");
    const dialog = api.createDialog(shell, {
      label: "Command palette",
      closeOnBackdrop: true,
      ...look
    });
    dialog.element.style.setProperty("--jso-dialog-width", "28rem");

    const commands = [
      { id: "toast", label: "Show a toast", detail: "Confirm that the action ran" },
      { id: "snackbar", label: "Archive with undo", detail: "Show a snackbar action" },
      { id: "copy", label: "Copy page link", detail: "Write the current URL" }
    ];

    function renderCommands(query) {
      results.replaceChildren();
      const needle = query.trim().toLowerCase();
      for (const command of commands) {
        if (needle && !(`${command.label} ${command.detail}`.toLowerCase().includes(needle))) {
          continue;
        }
        const row = button("", {
          class: "demo-diverse-command",
          "data-command": command.id
        });
        row.replaceChildren(api.createContentRow({
          label: command.label,
          detail: command.detail,
          icon: "⌘"
        }));
        results.append(row);
      }
    }

    function runCommand(id) {
      dialog.close();
      if (id === "toast") {
        api.createToast({ label: "Command completed", icon: "✓" }, {
          duration: 3000, level: "success", ...look
        });
      } else if (id === "snackbar") {
        api.createSnackbar({ label: "Item archived", icon: "▣" }, {
          duration: 5000,
          action: { label: "Undo", onAction() {} },
          ...look
        });
      } else if (id === "copy") {
        navigator.clipboard?.writeText(location.href).catch(() => {});
        api.createToast({ label: "Page link copied", icon: "⧉" }, {
          duration: 2500, ...look
        });
      }
    }

    renderCommands("");
    trigger.addEventListener("click", () => {
      dialog.open();
      search.focus();
    });
    search.addEventListener("input", () => renderCommands(search.value));
    results.addEventListener("click", (event) => {
      const row = event.target.closest("[data-command]");
      if (row) runCommand(row.dataset.command);
    });
    const onKey = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      dialog.open();
      search.focus();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      dialog.destroy();
      shell.destroy();
      stage.remove();
    };
  }

  function mountInbox(host, demoShell) {
    const api = globalThis.JSOverlay;
    const look = overlayLook(demoShell);
    const stage = document.createElement("div");
    stage.className = "demo-diverse-stage";
    const intro = document.createElement("p");
    intro.textContent = "Open the inbox drawer, read a message, or delete it with undo.";
    const actions = document.createElement("div");
    actions.className = "demo-diverse-actions";
    const openButton = button("Open inbox");
    const incoming = button("Simulate incoming message");
    actions.append(openButton, incoming);
    stage.append(intro, actions);
    host.append(stage);

    let items = [
      { id: "welcome", from: "Maya", subject: "Welcome", body: "Your overlay inbox is ready." },
      { id: "invoice", from: "Billing", subject: "Invoice paid", body: "The March invoice is settled." }
    ];
    const list = api.createBlock([], { grow: true, scroll: true });
    const drawer = api.createDrawer(list, {
      label: "Inbox",
      side: "right",
      closeOnBackdrop: true,
      ...look
    });

    const readerBody = api.createBlock([]);
    const reader = api.createDialog(readerBody, {
      label: "Message",
      closeOnBackdrop: true,
      ...look
    });

    const confirmHost = button("Confirm delete");
    confirmHost.hidden = true;
    document.body.append(confirmHost);
    let pendingDelete;
    const confirm = api.createAlertDialog(confirmHost, {
      title: "Delete this message?",
      description: "You can undo the deletion from the snackbar.",
      cancelLabel: "Keep",
      confirmLabel: "Delete",
      onConfirm() {
        const removed = items.find((item) => item.id === pendingDelete);
        items = items.filter((item) => item.id !== pendingDelete);
        renderList();
        if (!removed) return;
        api.createSnackbar({
          label: "Message deleted",
          detail: removed.subject,
          icon: "▣"
        }, {
          duration: 6000,
          action: {
            label: "Undo",
            onAction() {
              items = [removed, ...items];
              renderList();
            }
          },
          ...look
        });
      },
      ...look
    });

    function renderList() {
      list.replaceChildren();
      const header = api.createContentRow({
        label: "Inbox",
        detail: `${items.length} messages`,
        icon: "✉",
        border: "bottom",
        inlineActions: [{ name: "close", label: "Close inbox", icon: "×" }]
      });
      header.addEventListener("jso:row-action", () => drawer.close());
      list.append(header);
      for (const item of items) {
        const row = api.createContentRow({
          label: item.subject,
          detail: `${item.from} · ${item.body}`,
          icon: "✉",
          inlineActions: [
            { name: "open", label: `Open ${item.subject}`, icon: "↗" },
            { name: "delete", label: `Delete ${item.subject}`, icon: "×" }
          ]
        });
        row.addEventListener("jso:row-action", (event) => {
          if (event.detail?.name === "open") openMessage(item);
          if (event.detail?.name === "delete") {
            pendingDelete = item.id;
            confirm.open();
          }
        });
        list.append(row);
      }
    }

    function openMessage(item) {
      const body = document.createElement("p");
      body.className = "demo-diverse-reader-body";
      body.textContent = item.body;
      readerBody.replaceChildren(
        api.createContentRow({
          label: item.subject,
          detail: item.from,
          icon: "✉",
          border: "bottom",
          inlineActions: [{ name: "close", label: "Close message", icon: "×" }]
        }),
        body
      );
      readerBody.querySelector('[data-jso-action="close"]')
        ?.addEventListener("click", () => reader.close());
      reader.open();
    }

    renderList();
    openButton.addEventListener("click", () => drawer.open());
    incoming.addEventListener("click", () => {
      const item = {
        id: `note-${Date.now()}`,
        from: "Maya",
        subject: "New reply",
        body: "A teammate just wrote back."
      };
      items = [item, ...items];
      renderList();
      api.createToast({
        label: "New message",
        detail: item.subject,
        icon: "✉",
        inlineActions: [{
          name: "open",
          label: "Open inbox",
          icon: "↗",
          closeOnActivate: true,
          action() { drawer.open(); }
        }]
      }, { duration: 5000, ...look });
    });

    return () => {
      confirm.destroy();
      reader.destroy();
      drawer.destroy();
      readerBody.destroy();
      list.destroy();
      confirmHost.remove();
      stage.remove();
    };
  }

  function mountGuidedTour(host, demoShell) {
    const api = globalThis.JSOverlay;
    const look = overlayLook(demoShell);
    const stage = document.createElement("div");
    stage.className = "demo-diverse-stage";
    const intro = document.createElement("p");
    intro.textContent = "Start the tour, then click each highlighted control to continue.";
    const actions = document.createElement("div");
    actions.className = "demo-diverse-actions";
    const start = button("Start tour");
    const chat = button("Open chat launcher", { class: "demo-diverse-tour-target" });
    const palette = button("Find a command", { class: "demo-diverse-tour-target" });
    const inbox = button("Review inbox", { class: "demo-diverse-tour-target" });
    actions.append(start, chat, palette, inbox);
    stage.append(intro, actions);
    host.append(stage);
    const tooltip = api.createTooltip(start, "Highlight the next control", look);

    const steps = [
      { target: chat, label: "Open the chat", detail: "A launcher can open a modal conversation." },
      { target: palette, label: "Run a command", detail: "A palette is a searchable modal dialog." },
      { target: inbox, label: "Check the inbox", detail: "A drawer can hold a mailbox." }
    ];
    let index = 0;
    let spotlight;

    function showStep() {
      spotlight?.destroy();
      const step = steps[index];
      spotlight = api.createSpotlight(step.target, {
        label: step.label,
        detail: `${step.detail} Click the highlighted control to continue.`
      }, {
        duration: 0,
        backdrop: "darken",
        closeOnTargetClick: true,
        ...look
      });
    }

    function advance(event) {
      if (!spotlight) return;
      event.preventDefault();
      if (index >= steps.length - 1) {
        spotlight.destroy();
        spotlight = undefined;
        api.createToast({ label: "Tour complete", icon: "✓" }, {
          duration: 3000, level: "success", ...look
        });
        return;
      }
      index += 1;
      showStep();
    }

    start.addEventListener("click", () => {
      index = 0;
      showStep();
    });
    for (const step of steps) {
      step.target.addEventListener("click", advance);
    }

    return () => {
      spotlight?.destroy();
      tooltip.destroy();
      for (const step of steps) {
        step.target.removeEventListener("click", advance);
      }
      stage.remove();
    };
  }

  function mountGalleryComments(host, demoShell) {
    const api = globalThis.JSOverlay;
    const look = overlayLook(demoShell);
    const stage = document.createElement("div");
    stage.className = "demo-diverse-stage demo-diverse-gallery";
    const intro = document.createElement("p");
    intro.textContent = "Open the image, then open comments without leaving the lightbox.";
    const thumb = button("", { class: "demo-diverse-thumb", "aria-label": "Open landscape" });
    const thumbImage = document.createElement("img");
    thumbImage.src = galleryImage;
    thumbImage.alt = "";
    thumb.append(thumbImage);
    stage.append(intro, thumb);
    host.append(stage);

    const image = document.createElement("img");
    image.src = galleryImage;
    image.alt = "Illustrated mountain landscape";
    const caption = api.createContentRow({
      label: "Mountain landscape",
      detail: "Lightbox with a nested comment popover",
      icon: "◇",
      inlineActions: [{ name: "comments", label: "Comments", icon: "💬" }]
    });
    const commentsButton = caption.querySelector('[data-jso-action="comments"]');
    const shell = api.createBlock([caption, image]);
    const lightbox = api.createLightbox(shell, {
      label: "Landscape preview",
      closeButton: true,
      ...look
    });

    const comments = [
      { author: "Maya", text: "The ridge line is clear." },
      { author: "You", text: "Saved for the recap." }
    ];
    const thread = api.createBlock([]);
    const popover = api.createPopover(commentsButton, thread, {
      label: "Image comments",
      ...look
    });

    function renderThread() {
      thread.replaceChildren();
      for (const comment of comments) {
        thread.append(api.createContentRow({
          label: comment.author,
          detail: comment.text,
          icon: "💬"
        }));
      }
      const form = document.createElement("form");
      form.className = "demo-diverse-composer";
      const field = document.createElement("input");
      field.name = "comment";
      field.placeholder = "Add a comment";
      field.setAttribute("aria-label", "Add a comment");
      const post = iconButton("Post comment", "➤");
      post.type = "submit";
      form.append(field, post);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = field.value.trim();
        if (!text) return;
        comments.push({ author: "You", text });
        field.value = "";
        renderThread();
        api.createToast({ label: "Comment posted", icon: "✓" }, {
          duration: 2500, ...look
        });
      });
      thread.append(form);
    }

    renderThread();
    thumb.addEventListener("click", () => lightbox.open());

    return () => {
      popover.destroy();
      lightbox.destroy();
      thread.destroy();
      shell.destroy();
      caption.destroy();
      stage.remove();
    };
  }

  const mounts = {
    "mini-chat": mountMiniChat,
    "command-palette": mountCommandPalette,
    inbox: mountInbox,
    "guided-tour": mountGuidedTour,
    "gallery-comments": mountGalleryComments
  };

  function renderRecipe(editor, demoShell, example) {
    const recipe = recipes[example];
    editor.replaceChildren();
    const toolbar = document.createElement("div");
    toolbar.className = "demo-workspace-toolbar";
    const actions = document.createElement("div");
    actions.className = "demo-workspace-actions";
    toolbar.append(actions);
    const heading = editor.parentElement.querySelector(
      ":scope > .demo-workspace-panel-title"
    );
    if (!heading) throw new TypeError("Missing workspace toolbar host");
    toolbar.prepend(heading);
    if (demoShell.settingsButton) actions.prepend(demoShell.settingsButton);
    const article = document.createElement("article");
    article.className = "demo-diverse-recipe";
    const title = document.createElement("h2");
    title.textContent = recipe.title;
    const summary = document.createElement("p");
    summary.textContent = recipe.summary;
    const list = document.createElement("ul");
    for (const part of recipe.parts) {
      const item = document.createElement("li");
      item.textContent = part;
      list.append(item);
    }
    article.append(title, summary, list);
    editor.append(toolbar, article);
  }

  function renderDiverseExample({
    editor, playground, demoShell, preset, writeCode
  }) {
    const example = preset.config.example;
    const mount = mounts[example];
    if (!mount || !recipes[example]) {
      throw new TypeError(`Unknown diverse example: ${example}`);
    }
    renderRecipe(editor, demoShell, example);
    playground.replaceChildren();
    let dispose = mount(playground, demoShell);
    const writeExampleCode = () => {
      writeCode({
        trigger: false,
        setup: sourceFor(example, overlayLook(demoShell)).join("\n"),
        cleanup: ["/* Destroy overlay instances created by this example. */"]
      });
    };
    const remount = () => {
      dispose();
      playground.replaceChildren();
      dispose = mount(playground, demoShell);
      writeExampleCode();
    };
    writeExampleCode();
    document.addEventListener("jso-demo:defaultschange", remount);
    document.addEventListener("jso-demo:schemechange", remount);
    return {
      setFramework() {},
      destroy() {
        document.removeEventListener("jso-demo:defaultschange", remount);
        document.removeEventListener("jso-demo:schemechange", remount);
        dispose();
        playground.replaceChildren();
        editor.replaceChildren();
      }
    };
  }

  globalThis.JSOverlayDiverseExamples = { renderDiverseExample };
})();
