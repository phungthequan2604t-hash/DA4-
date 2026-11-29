const mongoose=require('mongoose');
const schema=new mongoose.Schema({_id:String,teacherID:{type:mongoose.Schema.Types.ObjectId,required:true},courseID:mongoose.Schema.Types.ObjectId,room:String,date:String,period:Number});
schema.index({date:1,period:1,room:1});
module.exports=mongoose.model('room_bookings',schema);
