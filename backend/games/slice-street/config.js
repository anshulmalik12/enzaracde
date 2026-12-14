// Slice Street v1.9
// Every tuning value. After changing any of these, run: node tools/bot.mjs  (plays all three shops
// and prints how long each takes).
(function (root) {
  root.CONFIG = {
    seed: { value: 7, min: 1, max: 9999, step: 1 },              // seeds customer wishes and looks
    volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
    playerSpeed: { value: 7.2, min: 3, max: 14, step: 0.2 },     // chef walking speed, units/s
    carryBase: { value: 8, min: 2, max: 20, step: 1 },           // items the chef carries before upgrades
    beat: { value: 0.11, min: 0.03, max: 0.5, step: 0.01 },      // seconds between picking up or putting down items
    staffSpeed: { value: 4.4, min: 2, max: 12, step: 0.2 },
    staffCarry: { value: 4, min: 1, max: 12, step: 1 },
    machineIn: { value: 8, min: 2, max: 30, step: 1 },           // ingredients a machine can hold, of each kind
    machineOut: { value: 8, min: 2, max: 30, step: 1 },          // finished items waiting on a machine
    counterCap: { value: 12, min: 4, max: 40, step: 1 },         // pizzas of each kind on the counter
    customerSpeed: { value: 4.6, min: 2, max: 10, step: 0.2 },
    arriveGap: { value: 4.2, min: 1.5, max: 15, step: 0.1 },     // seconds between customers in a new shop
    serveTime: { value: 0.7, min: 0.1, max: 4, step: 0.1 },
    eatTime: { value: 6, min: 2, max: 20, step: 0.5 },
    tipShare: { value: 0.6, min: 0, max: 2, step: 0.05 },        // dine-in tip as a share of the bill
    deliveryBonus: { value: 1.5, min: 1, max: 3, step: 0.05 },   // delivery orders pay this much more
    payTime: { value: 1.3, min: 0.3, max: 5, step: 0.1 },        // seconds on an unlock square to pay it in full
    boostSeconds: { value: 90, min: 20, max: 600, step: 10 },    // length of a rewarded boost
    cashDrop: { value: 8, min: 2, max: 40, step: 1 },            // rewarded cash drop, in margherita prices
    offlineShare: { value: 0.25, min: 0, max: 1, step: 0.05 },   // share of income earned while away (needs a cashier)
    adFinishShare: { value: 0.5, min: 0, max: 1, step: 0.05 },  // reward ad pays the rest of an unlock once this share is paid or in hand
    offlineMaxUnlocks: { value: 2, min: 0.5, max: 6, step: 0.5 }, // most you can earn away, in next-unlock prices
    offlineCapMin: { value: 120, min: 10, max: 600, step: 10 },  // minutes of absence that count
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CONFIG;
})(typeof window !== 'undefined' ? window : this);
