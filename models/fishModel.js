const m=require('mongoose');
const schema=(fields)=>new m.Schema(fields,{timestamps:true});
exports.Wallet=m.model('fishWallet',schema({_id:String,balance:{type:Number,default:0}}));
exports.Topup=m.model('fishTopup',schema({studentID:String,amount:Number,price:{type:Number,default:0},status:{type:String,default:'pending'},reviewer:String}));
exports.Ledger=m.model('fishLedger',schema({_id:String,owner:String,amount:Number,description:String}));
