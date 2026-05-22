const ballTypes = {
  Baseball: {
    type: "Baseball",
    emoji: "\u26be",
    color: 0xd8d8d8,
    basePrice: 8.99
  },
  Basketball: {
    type: "Basketball",
    emoji: "\ud83c\udfc0",
    color: 0xc77735,
    basePrice: 19.99
  },
  Football: {
    type: "Football",
    emoji: "\ud83c\udfc8",
    color: 0x8b5a3c,
    basePrice: 16.49
  }
};

const sizes = {
  S: { label: "Small", priceDelta: -2.0 },
  M: { label: "Medium", priceDelta: 0 },
  L: { label: "Large", priceDelta: 3.5 }
};

const throwTargets = {
  direction: ["left field", "upstairs", "down the hallway", "toward the hoop"],
  person: ["Avery", "Jordan", "Sam", "Coach Lee"]
};

module.exports = {
  ballTypes,
  sizes,
  throwTargets
};
