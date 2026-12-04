const m = require('mongoose');
const schema = new m.Schema({postId:{type:m.Schema.Types.ObjectId,required:true,index:true},authorId:{type:m.Schema.Types.ObjectId,required:true},authorName:{type:String,required:true},authorRole:{type:String,enum:['student','teacher'],required:true},content:{type:String,required:true,trim:true,maxlength:2000}},{timestamps:true});
schema.index({postId:1,createdAt:-1,_id:-1});
module.exports=m.model('forumComments',schema);
