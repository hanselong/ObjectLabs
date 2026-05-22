const express = require("express");
const { ballTypes, sizes, throwTargets } = require("../data/alto");

const router = express.Router();

function makeLog(level, message) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    level,
    message,
    timestamp: new Date().toISOString()
  };
}

function createInitialState() {
  return {
    nextId: 1,
    balls: [],
    log: [
      makeLog("system", "Alto is ready. Compare Ball(type), Ball(type, size), and overloaded throw actions.")
    ]
  };
}

function roundMoney(value) {
  return Number(Number(value).toFixed(2));
}

function getPrice(ballType, size) {
  return roundMoney(ballType.basePrice + sizes[size].priceDelta);
}

function buildName(ballType, size, id) {
  return `${size} ${ballType.type} #${id}`;
}

function normalizeBall(ball) {
  if (!ball || typeof ball !== "object") return null;
  const type = typeof ball.ballType === "string" ? ball.ballType : "";
  const size = typeof ball.size === "string" ? ball.size : "M";
  if (!ballTypes[type] || !sizes[size]) return null;
  const id = Number(ball.id);
  if (!Number.isInteger(id) || id <= 0) return null;

  const ballType = ballTypes[type];
  const computedPrice = getPrice(ballType, size);
  return {
    id,
    kind: "ball",
    ballType: ballType.type,
    size,
    emoji: ballType.emoji,
    color: ballType.color,
    price: computedPrice,
    name: typeof ball.name === "string" && ball.name.trim() ? ball.name.trim() : buildName(ballType, size, id),
    constructors: ["Ball(type)", "Ball(type, size)"],
    actions: ["throw(direction)", "throw(person)", "getPrice()"]
  };
}

function normalizeLog(entry) {
  if (!entry || typeof entry !== "object") return null;
  return {
    id: typeof entry.id === "string" && entry.id.trim() ? entry.id : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    level: typeof entry.level === "string" && entry.level.trim() ? entry.level.trim() : "system",
    message: typeof entry.message === "string" && entry.message.trim() ? entry.message.trim() : "State updated.",
    timestamp: typeof entry.timestamp === "string" && entry.timestamp.trim() ? entry.timestamp : new Date().toISOString()
  };
}

function normalizeState(input) {
  const fallback = createInitialState();
  if (!input || typeof input !== "object") return fallback;

  const balls = Array.isArray(input.balls) ? input.balls.map(normalizeBall).filter(Boolean) : [];
  const maxId = balls.reduce((max, ball) => Math.max(max, ball.id), 0);
  const requestedNextId = Number(input.nextId);
  const nextId = Number.isInteger(requestedNextId) && requestedNextId > maxId ? requestedNextId : maxId + 1;

  return {
    nextId,
    balls,
    log: Array.isArray(input.log) ? input.log.map(normalizeLog).filter(Boolean).slice(0, 20) : fallback.log
  };
}

function pushLog(state, level, message) {
  state.log.unshift(makeLog(level, message));
  state.log = state.log.slice(0, 20);
}

function payload(state) {
  return {
    nextId: state.nextId,
    balls: state.balls,
    log: state.log
  };
}

router.get("/reference", (_req, res) => {
  res.json({
    ballTypes: Object.values(ballTypes),
    sizes: Object.entries(sizes).map(([key, value]) => ({
      code: key,
      label: value.label,
      priceDelta: value.priceDelta,
      isDefault: key === "M"
    })),
    constructors: ["Ball(type)", "Ball(type, size)"],
    overloads: {
      "throw(direction)": throwTargets.direction,
      "throw(person)": throwTargets.person,
      "getPrice()": []
    }
  });
});

router.get("/initial-state", (_req, res) => {
  res.json(payload(createInitialState()));
});

router.post("/spawn", (req, res) => {
  const state = normalizeState(req.body && req.body.state);
  const requestedType = String(req.body && req.body.ballType || "").trim();
  const requestedSize = String(req.body && req.body.size || "M").trim().toUpperCase() || "M";
  const ballType = ballTypes[requestedType];
  const size = sizes[requestedSize] ? requestedSize : null;

  if (!ballType) {
    return res.status(400).json({ error: "Pick Baseball, Basketball, or Football." });
  }
  if (!size) {
    return res.status(400).json({ error: "Size must be S, M, or L." });
  }

  const id = state.nextId++;
  const ball = {
    id,
    kind: "ball",
    ballType: ballType.type,
    size,
    emoji: ballType.emoji,
    color: ballType.color,
    price: getPrice(ballType, size),
    name: buildName(ballType, size, id),
    constructors: ["Ball(type)", "Ball(type, size)"],
    actions: ["throw(direction)", "throw(person)", "getPrice()"]
  };

  state.balls.push(ball);
  if (size === "M") {
    pushLog(state, "system", `Created ${ball.name} using Ball(type), which defaults size to M.`);
  } else {
    pushLog(state, "system", `Created ${ball.name} using Ball(type, size).`);
  }
  return res.status(201).json(payload(state));
});

router.post("/invoke", (req, res) => {
  const state = normalizeState(req.body && req.body.state);
  const id = Number(req.body && req.body.id);
  const action = String(req.body && req.body.action || "").trim();
  const targetType = String(req.body && req.body.targetType || "").trim();
  const targetValue = String(req.body && req.body.targetValue || "").trim();
  const ball = state.balls.find((entry) => entry.id === id);

  if (!ball) {
    return res.status(404).json({ error: "Ball not found." });
  }

  if (action === "getPrice") {
    pushLog(state, "success", `${ball.name}.getPrice() -> $${ball.price.toFixed(2)}`);
    return res.json(payload(state));
  }

  if (action === "throw") {
    if (targetType === "direction" && throwTargets.direction.includes(targetValue)) {
      pushLog(state, "success", `${ball.name}.throw(direction) -> threw it toward ${targetValue}.`);
      return res.json(payload(state));
    }
    if (targetType === "person" && throwTargets.person.includes(targetValue)) {
      pushLog(state, "success", `${ball.name}.throw(person) -> threw it to ${targetValue}.`);
      return res.json(payload(state));
    }
    return res.status(400).json({ error: "Choose a valid direction or person for throw(...)." });
  }

  return res.status(400).json({ error: "Unknown action." });
});

router.post("/remove", (req, res) => {
  const state = normalizeState(req.body && req.body.state);
  const id = Number(req.body && req.body.id);
  state.balls = state.balls.filter((ball) => ball.id !== id);
  pushLog(state, "system", `Removed ball #${id}.`);
  return res.json(payload(state));
});

router.post("/reset", (_req, res) => {
  res.json(payload(createInitialState()));
});

module.exports = router;
