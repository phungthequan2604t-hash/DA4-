const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  _id: mongoose.Schema.Types.ObjectId,
  bankBalance: {type:Number, default:10000000,min:0},
  balance: {type:Number, default:0,min:0},
  transfers: [{amount:Number, status:{type:String,enum:["pending","approved","rejected"]}, createdAt:Date, reviewedAt:Date, reviewedBy:mongoose.Schema.Types.ObjectId}]
},{timestamps:true});
module.exports = mongoose.model("vnd_wallets",schema);
