const Teacher = require("../models/teacherModel");
const Admin = require("../models/adminModel");
const Notification = require("../models/notificationModel");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const {validCredential} = require("../utils/credentials");
const dir = path.join(__dirname,"..","private-credentials");
const fail = (res,message,status=400)=>res.status(status).json({success:false,message});
const wrap = fn => async(req,res)=>{try {await fn(req,res)} catch(e){return fail(res,e.name === "VersionError" ? "Hồ sơ vừa thay đổi, vui lòng tải lại" : "Không thể xử lý văn bằng",e.name === "VersionError" ? 409 : 500)}};
exports.list = wrap(async(req,res)=>{const t=await Teacher.findById(req.user.id);if(!t)return fail(res,"Không tìm thấy hồ sơ",404);if(t.isModified("certificates") || t.certificates.some(c=>c.isNew))await t.save();res.json({success:true,data:t.certificates});});
exports.save = wrap(async(req,res)=>{
 const t=await Teacher.findById(req.user.id);if(!t||t.isBlocked)return fail(res,"Tài khoản không khả dụng",403);
 const old=req.params.id?t.certificates.id(req.params.id):null;if(req.params.id&&!old)return fail(res,"Không tìm thấy văn bằng",404);
 const b=req.body;const fields={};for(const k of ["title","issuer","major","serial","issuedDate","expiryDate","kind","level"])fields[k]=String(b[k]||"").trim().slice(0,300);
 const dateOk=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!fields.title||!fields.issuer||!fields.major||!dateOk(fields.issuedDate)||fields.issuedDate>new Date().toISOString().slice(0,10)||!["degree","certificate"].includes(fields.kind)|| (fields.kind==="degree"&&!fields.level)|| (fields.expiryDate&&(!dateOk(fields.expiryDate)||fields.expiryDate<fields.issuedDate)))return fail(res,"Thông tin văn bằng hoặc ngày cấp không hợp lệ");
 fields.year=fields.issuedDate.slice(0,4);fields.fileUrl=old?.fileUrl||"";
 if(b.file){const m=String(b.file).match(/^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,([A-Za-z0-9+/=]+)$/);if(!m)return fail(res,"Chỉ nhận JPG, PNG, WEBP, PDF");const buf=Buffer.from(m[2],"base64");if(!buf.length||buf.length>5*1024*1024)return fail(res,"File tối đa 5 MB");const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"}[m[1]];const good=ext==="pdf"?buf.subarray(0,5).toString()==="%PDF-":ext==="jpg"?buf[0]===255&&buf[1]===216:ext==="png"?buf.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex")):buf.subarray(0,4).toString()==="RIFF"&&buf.subarray(8,12).toString()==="WEBP";if(!good)return fail(res,"Nội dung file không hợp lệ");fs.mkdirSync(dir,{recursive:true});const name=crypto.randomUUID()+"."+ext;fs.writeFileSync(path.join(dir,name),buf);fields.fileUrl="/private-credentials/"+name;}
 if(!fields.fileUrl)return fail(res,"Cần đính kèm minh chứng");
 const history=old?[...old.history,{at:new Date(),action:"updated",previous:{title:old.title,issuer:old.issuer,verificationStatus:old.verificationStatus,certCode:old.certCode,documentHash:old.documentHash,verificationNote:old.verificationNote}}]:[{at:new Date(),action:"submitted"}];
 const next={...fields,history,verificationStatus:"pending_review"};if(old){next._id=old._id;t.certificates[t.certificates.indexOf(old)] = next;}else t.certificates.push(next);
 if(t.approvalStatus==="approved"&&!t.certificates.some(validCredential))t.approvalStatus="requires_update";
 await t.save();const admins=await Admin.find({isActive:true}).select("_id");await Notification.insertMany(admins.map(a=>({recipientId:a._id,recipientRole:"admin",title:"Văn bằng chờ duyệt",message:t.name+": "+fields.title,type:"approval",relatedId:t._id})));res.json({success:true,data:t.certificates});
});
exports.file = wrap(async(req,res)=>{const t=await Teacher.findById(req.params.teacherId||req.user.id);const c=t?.certificates.id(req.params.id);if(!c)return fail(res,"Không tìm thấy minh chứng",404);const url=c.fileUrl||"";const match=url.match(/^\/(private-credentials|uploads)\/([a-zA-Z0-9_.-]+)$/);if(!match||match[2]===".."||match[2]===".")return fail(res,"Minh chứng cũ cần tải lại",404);const file=path.join(__dirname,"..",match[1],match[2]);if(!fs.existsSync(file))return fail(res,"Không tìm thấy file",404);res.set("Cache-Control","no-store");res.set("X-Content-Type-Options","nosniff");res.download(file);});
