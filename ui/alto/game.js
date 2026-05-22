(function () {
  const apiBaseUrl = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL
    ? window.APP_CONFIG.API_BASE_URL
    : ""
  ).replace(/\/$/, "");

  const state = {
    ref: null,
    session: null,
    balls: [],
    log: [],
    selectedType: null,
    selectedSize: "M",
    inspectedId: null,
    busy: false,
    loadError: null
  };

  const VIEWPORT = { width: 1340, height: 940 };
  let scene;
  let stripScrollX = 0;
  const dragState = { active: false, startX: 0, scrollStart: 0, moved: false };

  new Phaser.Game({
    type: Phaser.AUTO,
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    parent: "app",
    backgroundColor: "#0b1420",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: { create }
  });

  function textStyle(size, color, bold) {
    return {
      fontFamily: "Trebuchet MS, sans-serif",
      fontSize: `${size}px`,
      color: color || "#eef7ff",
      fontStyle: bold ? "bold" : "normal"
    };
  }

  function wrappedStyle(size, color, width, bold) {
    const style = textStyle(size, color, bold);
    style.wordWrap = { width };
    return style;
  }

  function create() {
    scene = this;
    this.root = this.add.container(0, 0);
    this.input.on("pointerup", () => {
      dragState.active = false;
    });
    render();
    loadData();
  }

  async function loadData() {
    try {
      const refResponse = await fetch(`${apiBaseUrl}/api/reference`);
      const refPayload = await refResponse.json();
      if (!refResponse.ok) throw new Error(refPayload.error || "Unable to load Alto reference data.");
      state.ref = refPayload;
      if (!state.selectedType && refPayload.ballTypes.length) {
        state.selectedType = refPayload.ballTypes[0].type;
      }

      const stateResponse = await fetch(`${apiBaseUrl}/api/initial-state`);
      const sessionPayload = await stateResponse.json();
      if (!stateResponse.ok) throw new Error(sessionPayload.error || "Unable to load Alto state.");
      sync(sessionPayload);
      state.loadError = null;
    } catch (error) {
      state.loadError = error.message || "Unable to load Alto.";
    }
    render();
  }

  function sync(payload) {
    state.session = payload;
    state.balls = payload.balls;
    state.log = payload.log;
  }

  async function post(path, body) {
    state.busy = true;
    try {
      const response = await fetch(`${apiBaseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: state.session, ...(body || {}) })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Request failed.");
      sync(payload);
    } catch (error) {
      state.log = [{
        id: `alto-${Date.now()}`,
        level: "error",
        message: error.message,
        timestamp: new Date().toISOString()
      }].concat(state.log).slice(0, 20);
    } finally {
      state.busy = false;
      render();
    }
  }

  function render() {
    scene.root.removeAll(true);
    if (state.loadError) {
      addText(VIEWPORT.width / 2, VIEWPORT.height / 2, state.loadError, wrappedStyle(28, "#ff9c9c", 620, true)).setOrigin(0.5);
      return;
    }

    drawBackdrop();
    drawBuilder();
    drawCollection();
    drawInspector();
  }

  function drawBackdrop() {
    const g = scene.add.graphics();
    g.fillGradientStyle(0x0c1420, 0x142536, 0x081019, 0x081019, 1);
    g.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);
    g.fillStyle(0xffba5d, 0.12);
    g.fillCircle(180, 120, 120);
    g.fillStyle(0x70b9ff, 0.12);
    g.fillCircle(1160, 150, 180);
    scene.root.add(g);
  }

  function drawBuilder() {
    const x0 = 24;
    const y0 = 22;
    const w = 860;
    const h = 430;
    const panel = addRect(x0, y0, w, h, 0x0f1e2b, 0.94);
    panel.setStrokeStyle(1, 0xffffff, 0.09);

    addText(x0 + 18, y0 + 16, "Alto Constructor Lab", textStyle(28, "#ffcf8f", true));
    addText(x0 + 18, y0 + 54, "Focus: overloaded constructors, overloaded actions, and a getter.", textStyle(18, "#b6ccda"));

    addText(x0 + 18, y0 + 100, "Pick a Ball type", textStyle(22, "#eef7ff", true));
    addText(x0 + 18, y0 + 250, "Pick a size", textStyle(22, "#eef7ff", true));

    if (state.ref) {
      state.ref.ballTypes.forEach((ball, index) => {
        const bx = x0 + 18 + index * 270;
        const by = y0 + 132;
        const selected = state.selectedType === ball.type;
        const bg = addRect(bx, by, 252, 96, ball.color, selected ? 0.92 : 0.52);
        bg.setStrokeStyle(selected ? 3 : 1, selected ? 0xffcf8f : 0xffffff, selected ? 1 : 0.15);
        bg.setInteractive({ useHandCursor: true });
        bg.on("pointerup", () => {
          state.selectedType = ball.type;
          render();
        });
        addText(bx + 42, by + 18, ball.emoji, textStyle(38, "#ffffff")).setOrigin(0.5);
        addText(bx + 84, by + 18, ball.type, textStyle(22, "#ffffff", true));
        addText(bx + 84, by + 54, `Base price: $${ball.basePrice.toFixed(2)}`, textStyle(16, "#eef7ff"));
      });

      state.ref.sizes.forEach((size, index) => {
        const bx = x0 + 18 + index * 138;
        const by = y0 + 286;
        const selected = state.selectedSize === size.code;
        const bg = addRect(bx, by, 122, 54, selected ? 0x335b7b : 0x1d3245, 1);
        bg.setStrokeStyle(selected ? 3 : 1, selected ? 0xffcf8f : 0xffffff, selected ? 1 : 0.15);
        bg.setInteractive({ useHandCursor: true });
        bg.on("pointerup", () => {
          state.selectedSize = size.code;
          render();
        });
        addText(bx + 61, by + 16, `${size.code} · ${size.label}`, textStyle(18, "#ffffff", true)).setOrigin(0.5, 0);
        addText(bx + 61, by + 34, size.isDefault ? "default" : `${size.priceDelta > 0 ? "+" : ""}${size.priceDelta.toFixed(2)}`, textStyle(14, "#d6e9f8")).setOrigin(0.5, 0);
      });

      const constructorLabel = state.selectedSize === "M"
        ? `Constructor preview: Ball("${state.selectedType || "Type"}")`
        : `Constructor preview: Ball("${state.selectedType || "Type"}", "${state.selectedSize}")`;
      addText(x0 + 18, y0 + 364, constructorLabel, wrappedStyle(18, "#b6ccda", 520));

      btn(x0 + 560, y0 + 332, 180, 58, "Create Ball", () => {
        if (!state.selectedType) return;
        post("/api/spawn", { ballType: state.selectedType, size: state.selectedSize });
      }, state.selectedType ? 0x2b6b45 : 0x223229, state.selectedType ? 0x3c8d5b : 0x223229);

      btn(x0 + 752, y0 + 332, 108, 58, "Reset", () => {
        state.inspectedId = null;
        stripScrollX = 0;
        state.selectedSize = "M";
        post("/api/reset", {});
      }, 0x5d2c36, 0x7c3d49);
    }
  }

  function drawCollection() {
    const x0 = 24;
    const y0 = 480;
    const stripW = 860;
    const stripH = 210;
    addText(x0, y0 - 30, "Created Balls", textStyle(22, "#9cb6c8", true));
    addText(x0 + 170, y0 - 28, `${state.balls.length} active`, textStyle(18, "#6f8796"));

    if (!state.balls.length) {
      addText(x0, y0 + 30, "No ball instances yet. Create one above to compare constructor choices.", textStyle(22, "#b6ccda"));
      return;
    }

    const cardW = 210;
    const gap = 16;
    const contentW = state.balls.length * (cardW + gap) - gap;
    const maxScroll = Math.max(0, contentW - stripW);
    stripScrollX = Phaser.Math.Clamp(stripScrollX, 0, maxScroll);

    const maskShape = scene.add.rectangle(x0, y0, stripW, stripH, 0xffffff).setOrigin(0).setVisible(false);
    const strip = scene.add.container(0, 0);
    strip.setMask(maskShape.createGeometryMask());
    scene.root.add(strip);

    state.balls.forEach((ball, index) => {
      const bx = x0 + index * (cardW + gap) - stripScrollX;
      const by = y0;
      const selected = state.inspectedId === ball.id;
      const bg = scene.add.rectangle(bx, by, cardW, 188, ball.color, selected ? 0.95 : 0.58).setOrigin(0);
      bg.setStrokeStyle(selected ? 4 : 1, selected ? 0xffcf8f : 0xffffff, selected ? 1 : 0.14);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", (pointer) => {
        dragState.active = true;
        dragState.startX = pointer.x;
        dragState.scrollStart = stripScrollX;
        dragState.moved = false;
      });
      bg.on("pointermove", (pointer) => {
        if (!dragState.active) return;
        const dx = dragState.startX - pointer.x;
        if (Math.abs(dx) > 5) dragState.moved = true;
        if (dragState.moved) {
          stripScrollX = Phaser.Math.Clamp(dragState.scrollStart + dx, 0, maxScroll);
          render();
        }
      });
      bg.on("pointerup", () => {
        if (!dragState.moved) {
          state.inspectedId = ball.id;
          render();
        }
        dragState.active = false;
      });
      strip.add(bg);
      strip.add(scene.add.text(bx + cardW / 2, by + 30, ball.emoji, textStyle(52, "#ffffff")).setOrigin(0.5));
      strip.add(scene.add.text(bx + cardW / 2, by + 78, ball.name, wrappedStyle(20, "#ffffff", cardW - 18, true)).setOrigin(0.5));
      strip.add(scene.add.text(bx + 14, by + 126, `Type: ${ball.ballType}`, textStyle(16, "#e6f1f8")));
      strip.add(scene.add.text(bx + 14, by + 150, `Size: ${ball.size}`, textStyle(16, "#e6f1f8")));
      strip.add(scene.add.text(bx + 14, by + 172, `Price: $${ball.price.toFixed(2)}`, textStyle(16, "#ffcf8f", true)));

      const removeBg = scene.add.rectangle(bx + cardW - 30, by + 6, 24, 24, 0x611b1b, 0.85).setOrigin(0);
      removeBg.setInteractive({ useHandCursor: true });
      removeBg.on("pointerup", () => {
        if (dragState.moved) return;
        if (state.inspectedId === ball.id) state.inspectedId = null;
        post("/api/remove", { id: ball.id });
      });
      strip.add(removeBg);
      strip.add(scene.add.text(bx + cardW - 18, by + 18, "\u00d7", textStyle(18, "#ffb0b0", true)).setOrigin(0.5));
    });
  }

  function drawInspector() {
    const x0 = 910;
    const y0 = 22;
    const pw = 406;
    const ph = 868;
    const panel = addRect(x0, y0, pw, ph, 0x0f1e2b, 0.94);
    panel.setStrokeStyle(1, 0xffffff, 0.08);
    addText(x0 + 18, y0 + 16, "Inspector", textStyle(22, "#9cb6c8", true));

    const ball = state.balls.find((entry) => entry.id === state.inspectedId);
    if (!ball) {
      addText(x0 + pw / 2, y0 + ph / 2 - 30, "Select a ball to inspect\nconstructors and overloaded actions.", wrappedStyle(24, "#b6ccda", 300)).setOrigin(0.5);
      drawLog(x0 + 18, y0 + 620, pw - 36, 220);
      return;
    }

    let y = y0 + 54;
    addText(x0 + 18, y, `${ball.emoji} ${ball.name}`, wrappedStyle(28, "#ffffff", 330, true));
    y += 70;
    addText(x0 + 18, y, "Constructor overloads", textStyle(18, "#ffcf8f", true));
    y += 28;
    ball.constructors.forEach((label) => {
      addText(x0 + 18, y, label, textStyle(17, "#dceaf6"));
      y += 24;
    });

    y += 8;
    addText(x0 + 18, y, "Action overloads", textStyle(18, "#ffcf8f", true));
    y += 30;
    addText(x0 + 18, y, "throw(direction)", textStyle(16, "#b6ccda", true));
    y += 24;
    state.ref.overloads["throw(direction)"].forEach((value, index) => {
      btn(x0 + 18 + (index % 2) * 182, y + Math.floor(index / 2) * 44, 170, 34, value, () => {
        post("/api/invoke", { id: ball.id, action: "throw", targetType: "direction", targetValue: value });
      }, 0x25405a, 0x31587b);
    });
    y += 96;
    addText(x0 + 18, y, "throw(person)", textStyle(16, "#b6ccda", true));
    y += 24;
    state.ref.overloads["throw(person)"].forEach((value, index) => {
      btn(x0 + 18 + (index % 2) * 182, y + Math.floor(index / 2) * 44, 170, 34, value, () => {
        post("/api/invoke", { id: ball.id, action: "throw", targetType: "person", targetValue: value });
      }, 0x5a3c24, 0x7b5533);
    });
    y += 96;
    addText(x0 + 18, y, "Getter", textStyle(18, "#ffcf8f", true));
    y += 28;
    btn(x0 + 18, y, 170, 38, "getPrice()", () => {
      post("/api/invoke", { id: ball.id, action: "getPrice" });
    }, 0x2d5a43, 0x3d7c5b);
    addText(x0 + 204, y + 8, `Current value: $${ball.price.toFixed(2)}`, textStyle(18, "#dceaf6"));

    drawLog(x0 + 18, y0 + 620, pw - 36, 220, ball);
  }

  function drawLog(x, y, width, height, ball) {
    const box = addRect(x, y, width, height, 0x101a24, 0.9);
    box.setStrokeStyle(1, 0xffffff, 0.08);
    addText(x + 14, y + 12, "Recent Log", textStyle(18, "#9cb6c8", true));

    const entries = ball
      ? state.log.filter((entry) => entry.message.indexOf(ball.name) !== -1 || entry.message.indexOf(`#${ball.id}`) !== -1).slice(0, 6)
      : state.log.slice(0, 6);

    entries.forEach((entry, index) => {
      const color = entry.level === "error" ? "#ff9c9c" : entry.level === "success" ? "#a6ffcb" : "#d2e4f2";
      addText(x + 14, y + 44 + index * 28, entry.message, wrappedStyle(14, color, width - 24));
    });
  }

  function addRect(x, y, w, h, fill, alpha) {
    const rect = scene.add.rectangle(x, y, w, h, fill, alpha).setOrigin(0);
    scene.root.add(rect);
    return rect;
  }

  function addText(x, y, value, style) {
    const text = scene.add.text(x, y, value, style);
    scene.root.add(text);
    return text;
  }

  function btn(x, y, w, h, label, onClick, fill, hover) {
    const bg = addRect(x, y, w, h, fill, 1);
    bg.setStrokeStyle(1, 0xffffff, 0.12);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerover", () => bg.setFillStyle(hover, 1));
    bg.on("pointerout", () => bg.setFillStyle(fill, 1));
    bg.on("pointerup", () => {
      if (!state.busy) onClick();
    });
    addText(x + w / 2, y + h / 2, label, textStyle(Math.min(18, h - 10), "#f0f8ff", true)).setOrigin(0.5);
  }
})();
