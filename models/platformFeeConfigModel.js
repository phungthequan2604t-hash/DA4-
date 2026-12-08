const mongoose = require("mongoose");
module.exports = mongoose.model("platform_fee_configs", new mongoose.Schema({
  _id: {type:String, default:"default"},
  rateBps: {type:Number, min:0, max:500, default:250, validate:Number.isInteger}
}, {timestamps:true}));
