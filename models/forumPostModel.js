const m=require('mongoose');
const categories=['find_tutor','find_student','knowledge','qa','group_resources'];
const schema=new m.Schema({authorId:{type:m.Schema.Types.ObjectId,ref:'accounts',required:true},authorName:{type:String,required:true},authorRole:{type:String,enum:['student','teacher'],required:true},category:{type:String,enum:categories,required:true},title:{type:String,trim:true,required:true,maxlength:200},content:{type:String,trim:true,required:true,maxlength:5000},status:{type:String,enum:['pending','approved','rejected'],default:'pending'},reason:{type:String,default:''},seedKey:{type:String,unique:true,sparse:true}},{timestamps:true});
module.exports=m.model('forumPosts',schema);
