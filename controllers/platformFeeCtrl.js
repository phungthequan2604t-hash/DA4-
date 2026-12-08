const Config = require("../models/platformFeeConfigModel");
const Order = require("../models/paymentOrderModel");
const {getRateBps} = require("../utils/platformFee");
exports.update = async (req,res) => {
  try {
    const rateBps = req.body.rateBps;
    if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 500) return res.status(400).json({success:false,message:"Phí phải từ 0 đến 5%"});
    await Config.findOneAndUpdate({_id:"default"},{$set:{rateBps}},{upsert:true,runValidators:true});
    res.json({success:true,data:{rateBps}});
  } catch(e) {res.status(500).json({success:false,message:"Không thể lưu phí"});}
};
exports.overview = async (req,res) => {
  try {
    const match = {platformFeeBps:{$exists:true}, verifiedAt:{$type:"date"}, status:{$in:["paid","refund_requested","refunded"]}};
    if (req.query.month) {
      if (!/^\\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month)) return res.status(400).json({success:false,message:"Tháng không hợp lệ"});
      const start = new Date(req.query.month+"-01T00:00:00+07:00");
      const [y,m] = req.query.month.split("-").map(Number);
      const end = new Date(Date.UTC(y,m,1)-7*3600000);
      match.verifiedAt = {$gte:start,$lt:end};
    }
    if (["course","session","retake"].includes(req.query.type)) match.targetType=req.query.type;
    if (["vnd_bank","vnd_vietqr","metamask_token"].includes(req.query.method)) match.paymentMethod=req.query.method;
    const [groups,orders,rateBps] = await Promise.all([
      Order.aggregate([{$match:match},{$group:{_id:{type:"$targetType",status:"$status"},count:{$sum:1},base:{$sum:"$baseAmountVnd"},fee:{$sum:"$platformFeeVnd"},total:{$sum:"$amountVnd"}}}]),
      Order.find(match).select("orderCode targetType paymentMethod status verifiedAt baseAmountVnd platformFeeVnd platformFeeBps amountVnd").sort({verifiedAt:-1}).limit(200).lean(),getRateBps()
    ]);
    res.json({success:true,data:{groups,orders,rateBps}});
  } catch(e) {res.status(500).json({success:false,message:"Không thể tải doanh thu"});}
};
