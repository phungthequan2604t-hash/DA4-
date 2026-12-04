const Post=require('../models/forumPostModel');
const Account=require('../models/accountModel');
const wrap=fn=>async(req,res)=>{try{await fn(req,res)}catch(e){res.status(e.name==='ValidationError'||e.name==='CastError'?400:500).json({success:false,message:'Không thể xử lý yêu cầu diễn đàn'});}};
const send=(res,data)=>res.json({success:true,data});
exports.list=wrap(async(req,res)=>{const filter=req.user.role==='admin'?{}:{status:'approved'};if(req.user.role==='admin'&&['approved','pending','rejected'].includes(req.query.status))filter.status=req.query.status;if(req.query.category)filter.category=req.query.category;const q=String(req.query.q||'').slice(0,100);if(q){const regex=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');filter.$or=[{title:regex},{content:regex},{authorName:regex}];}const page=Math.max(1,Math.min(10000,parseInt(req.query.page)||1));const [items,total]=await Promise.all([Post.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*10).limit(10).lean(),Post.countDocuments(filter)]);let stats;if(req.user.role==='admin'){const [all,approved,pending,rejected]=await Promise.all([Post.countDocuments({}),Post.countDocuments({status:'approved'}),Post.countDocuments({status:'pending'}),Post.countDocuments({status:'rejected'})]);stats={total:all,approved,pending,rejected};}send(res,{items,total,page,stats});});
exports.create=wrap(async(req,res)=>{const role=req.user.role;if(!['student','teacher'].includes(role))return res.status(403).json({success:false,message:'Không có quyền đăng bài'});const a=await Account.findOne({_id:req.user.accountId,roles:role,isBlocked:{$ne:true}}).select('name');if(!a)return res.status(403).json({success:false,message:'Không tìm thấy tài khoản'});const {title,content,category}=req.body;if((category==='find_tutor'&&role!=='student')||(category==='find_student'&&role!=='teacher'))return res.status(403).json({success:false,message:'Danh mục không phù hợp vai trò'});send(res,await Post.create({title,content,category,authorId:a._id,authorName:a.name,authorRole:role}));});
exports.review=wrap(async(req,res)=>{if(req.user.role!=='admin')return res.status(403).json({success:false,message:'Không có quyền duyệt'});const {status,reason}=req.body;if(!['approved','rejected'].includes(status)||(status==='rejected'&&!String(reason||'').trim()))return res.status(400).json({success:false,message:'Trạng thái hoặc lý do không hợp lệ'});const p=await Post.findOneAndUpdate({_id:req.params.id,status:'pending'},{$set:{status,reason:status==='rejected'?String(reason).slice(0,500):''}},{new:true,runValidators:true});if(!p)return res.status(404).json({success:false,message:'Không còn bài chờ duyệt'});send(res,p);});

const Comment=require('../models/forumCommentModel');
exports.comments=wrap(async(req,res)=>{
 const post=await Post.findOne({_id:req.params.id,status:'approved'}).select('_id');
 if(!post)return res.status(404).json({success:false,message:'Bài viết chưa được công khai'});
 const page=Math.max(1,Math.min(10000,parseInt(req.query.page)||1));
 const [items,total]=await Promise.all([Comment.find({postId:post._id}).select('-authorId -__v').sort({createdAt:-1,_id:-1}).skip((page-1)*20).limit(20).lean(),Comment.countDocuments({postId:post._id})]);
 send(res,{items,total,page});
});
exports.comment=wrap(async(req,res)=>{
 const role=req.user.role;
 if(!['student','teacher'].includes(role))return res.status(403).json({success:false,message:'Không có quyền bình luận'});
 const a=await Account.findOne({_id:req.user.accountId,roles:role,isBlocked:{$ne:true}}).select('name');
 if(!a)return res.status(403).json({success:false,message:'Tài khoản không hợp lệ'});
 const content=typeof req.body.content==='string'?req.body.content.trim():'';
 if(!content||content.length>2000)return res.status(400).json({success:false,message:'Bình luận phải có từ 1 đến 2000 ký tự'});
 const post=await Post.findOne({_id:req.params.id,status:'approved'}).select('_id');
 if(!post)return res.status(404).json({success:false,message:'Bài viết chưa được công khai'});
 await Comment.create({postId:post._id,authorId:a._id,authorName:a.name,authorRole:role,content});send(res,null);
});
exports.deleteComment=wrap(async(req,res)=>{
 const filter={_id:req.params.commentId,postId:req.params.id};
 if(req.user.role!=='admin')filter.authorId=req.user.accountId;
 const c=await Comment.findOneAndDelete(filter);
 if(!c)return res.status(404).json({success:false,message:'Không tìm thấy bình luận hoặc không có quyền xóa'});
 send(res,null);
});
