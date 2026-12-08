const router = require("express").Router();
const mongoose = require("mongoose");
const auth = require("../middlewares/authMiddleware");
const Wallet = require("../models/vndWalletModel");
router.use(auth);
const wrap = (role,fn) => async(req,res)=>{
  if(req.user.role!==role) return res.status(403).json({success:false,message:"Không đủ quyền"});
  try { return await fn(req,res); } catch(e){ console.error("VND wallet",e.message); return res.status(500).json({success:false,message:"Không thể xử lý giao dịch"}); }
};
const ok=(res,data)=>res.json({success:true,data});
const fail=(res,message)=>res.status(409).json({success:false,message});
async function ensure(id){
  return Wallet.findOneAndUpdate({_id:id},{$setOnInsert:{bankBalance:10000000,balance:0,transfers:[]}},{upsert:true,new:true,setDefaultsOnInsert:true});
}
router.get("/me",wrap("student",async(req,res)=>ok(res,await ensure(req.user.id))));
router.post("/topup",wrap("student",async(req,res)=>{
  const amount=Number(req.body.amount);
  if(!Number.isSafeInteger(amount)||amount<10000||amount>10000000) return fail(res,"Số tiền phải từ 10.000 đến 10.000.000 đ");
  if(!mongoose.isValidObjectId(req.body.requestId)) return fail(res,"Mã yêu cầu không hợp lệ");
  const id=new mongoose.Types.ObjectId(req.body.requestId);
  await ensure(req.user.id);
  const w=await Wallet.findOneAndUpdate({_id:req.user.id,bankBalance:{$gte:amount},"transfers._id":{$ne:id}},{$inc:{bankBalance:-amount},$push:{transfers:{_id:id,amount,status:"pending",createdAt:new Date()}}},{new:true});
  return w?ok(res,w):fail(res,"Số dư ngân hàng không đủ hoặc yêu cầu đã tồn tại");
}));
router.get("/admin",wrap("admin",async(req,res)=>ok(res,await Wallet.find({"transfers.status":"pending"}).lean())));
router.post("/admin/:wallet/:transfer",wrap("admin",async(req,res)=>{
  const {wallet,transfer}=req.params;
  if(!mongoose.isValidObjectId(wallet)||!mongoose.isValidObjectId(transfer)||!["approved","rejected"].includes(req.body.status)) return fail(res,"Yêu cầu không hợp lệ");
  const w=await Wallet.findOne({_id:wallet,transfers:{$elemMatch:{_id:transfer,status:"pending"}}});
  const t=w?.transfers.id(transfer);
  if(!t) return fail(res,"Giao dịch đã được xử lý hoặc không tồn tại");
  const status=req.body.status;
  const updated=await Wallet.findOneAndUpdate({_id:wallet,transfers:{$elemMatch:{_id:transfer,status:"pending"}}},{$inc:{[status==="approved"?"balance":"bankBalance"]:t.amount},$set:{"transfers.$.status":status,"transfers.$.reviewedAt":new Date(),"transfers.$.reviewedBy":req.user.id}},{new:true});
  return updated?ok(res,updated):fail(res,"Giao dịch đã được xử lý");
}));
module.exports=router;
