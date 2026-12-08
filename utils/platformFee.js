const Config = require("../models/platformFeeConfigModel");
async function getRateBps() {
  const cfg = await Config.findById("default").lean();
  return cfg ? cfg.rateBps : 250;
}
function splitFee(amount, rateBps) {
  const baseAmountVnd = Math.round(amount);
  if (!Number.isSafeInteger(baseAmountVnd) || baseAmountVnd < 0 || !Number.isInteger(rateBps) || rateBps < 0 || rateBps > 500) throw new Error("Invalid fee");
  const platformFeeVnd = Number((BigInt(baseAmountVnd)*BigInt(rateBps)+5000n)/10000n);
  const amountVnd = baseAmountVnd + platformFeeVnd;
  if (!Number.isSafeInteger(amountVnd)) throw new Error("Invalid total");
  return {baseAmountVnd, platformFeeVnd, platformFeeBps:rateBps, amountVnd};
}
module.exports = {getRateBps, splitFee};
