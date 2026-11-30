// Chạy từ thư mục gốc dự án: node scripts/seedDemoCourses.js --apply
const path = require('path');
const root = path.resolve(__dirname, '..');
require('dotenv').config({path:path.join(root,'.env')});
const m = require('mongoose');
const Course = require('../models/courseModel');
const Teacher = require('../models/teacherModel');
const Account = require('../models/accountModel');
const Room = require('../models/roomBookingModel');
const Session = require('../models/sessionModel');
const {schedule,overlap,rooms} = require('../utils/courseSchedule');
const data = [
['Toán cao cấp thực hành','Toán cao cấp','Giới hạn và đạo hàm|Tích phân|Ma trận và hệ phương trình|Ôn tập giải đề'],
['Vật lý đại cương','Vật lý đại cương','Động học|Động lực học|Điện từ|Bài tập tổng hợp'],
['Hóa hữu cơ dành cho sinh viên','Hóa hữu cơ','Cấu trúc phân tử|Nhóm chức|Cơ chế phản ứng|Bài tập tổng hợp'],
['Lập trình website Fullstack','Lập trình Web','HTML CSS JavaScript|React|Express và MongoDB|Dự án website'],
['Python và phân tích dữ liệu','Python','Cú pháp Python|Pandas|Trực quan hóa|Dự án phân tích'],
['IELTS Foundation','IELTS','Từ vựng và ngữ pháp|Listening Reading|Writing|Speaking và thi thử'],
['Luyện thi TOEIC 450–750','TOEIC','Từ vựng|Listening|Reading|Luyện đề'],
['Luyện thi tiếng Nhật JLPT N3','JLPT N3','Từ vựng Kanji|Ngữ pháp|Đọc hiểu|Nghe hiểu'],
['Tiếng Trung giao tiếp','Tiếng Trung','Phiên âm|Chào hỏi|Giao tiếp thường ngày|Hội thoại thực hành'],
['Kế toán tài chính thực hành','Kế toán tài chính','Nguyên lý|Định khoản|Sổ kế toán|Báo cáo tài chính'],
['SQL từ cơ bản đến nâng cao','SQL','SELECT|JOIN|GROUP BY và truy vấn con|Chỉ mục và dự án'],
['Java hướng đối tượng','Java','Cú pháp|Class và Object|Collections|Ứng dụng Java'],
['Lập trình C# và .NET','C#','Cú pháp|OOP|LINQ|Ứng dụng .NET'],
['Digital Marketing thực chiến','Marketing số','Chiến lược|SEO|Quảng cáo|Đo lường chiến dịch'],
['Sinh học đại cương','Sinh học đại cương','Tế bào|Di truyền|Sinh lý|Sinh thái'],
['Python cho người mới bắt đầu','Python','Biến và kiểu dữ liệu|Điều kiện và vòng lặp|Hàm|Bài tập dự án'],
['Toán ứng dụng kỹ thuật','Toán cao cấp','Đạo hàm|Tích phân|Phương trình vi phân|Ứng dụng kỹ thuật'],
['IELTS Writing chuyên sâu','IELTS','Task 1|Task 2|Liên kết ý|Chấm và sửa bài'],
['Tiếng Nhật trong công việc','Tiếng Nhật','Kính ngữ|Email|Hội thoại công sở|Thực hành tình huống'],
['ReactJS nâng cao','ReactJS','Hooks|Context và Redux|React Query|Tối ưu hiệu năng']
];
const day = (d,n=0)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const today= new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const apply=process.argv.includes('--apply');
async function main(){
 if(!process.env.MONGO_URI) throw Error('Thiếu MONGO_URI trong .env');
 await m.connect(process.env.MONGO_URI);
 let created=0,skipped=0,failed=0;
 for(let i=0;i<data.length;i++){
  const email=`gs${String(i+1).padStart(2,'0')}@demo.test`;
  const [title,subject,topics]=data[i];
  const account=await Account.findOne({email,roles:'teacher',isBlocked:{$ne:true}}).lean();
  const teacher=account&&await Teacher.findOne({_id:account.teacherProfileId,email,approvalStatus:'approved',isBlocked:{$ne:true}}).lean();
  if(!teacher||!(teacher.subjects||[]).includes(subject)){console.log('Bỏ qua: hồ sơ/chuyên môn không phù hợp',email);skipped++;continue;}
  const marker=`[DEMO-COURSE-${String(i+1).padStart(2,'0')}]`;
  const status=i<15?'published':i<18?'pending':'draft';
  const tx=await m.startSession();
  try{
   const result=await tx.withTransaction(async()=>{
    if(await Course.exists({teacherID:teacher._id,$or:[{title},{description:{$regex:marker.replace(/[\[\]]/g,'\\$&')}}]}).session(tx))return 'exists';
    const existing=await Course.find({teacherID:teacher._id,status:'published'}).session(tx).lean();
    const sessions=await Session.find({teacherID:teacher._id,status:{$in:['pending','confirmed','accepted']}}).session(tx).lean();
    let chosen;
    for(let shift=0;shift<56&&!chosen;shift+=7){
     for(const weekdays of [[1,3],[2,4],[6,0]]){
      for(const fromPeriod of [1,3,6,8,11,13]){
       const startDate=day(today,14+shift),endDate=day(startDate,27),deadline=day(startDate,-1);
       const b={startDate,endDate,deadline,weekdays,fromPeriod,toPeriod:fromPeriod+1};
       const lessons=schedule(b);
       if(lessons.some(l=>(teacher.daysOff||[]).includes(l.date)))continue;
       if(existing.some(c=>c.lessons.some(l=>lessons.some(s=>overlap(l,s)))))continue;
       if(sessions.some(s=>lessons.some(l=>overlap(l,{date:s.date||s.scheduleDateTime.split('T')[0],startTime:s.startTime||s.scheduleDateTime.split('T')[1],endTime:s.endTime||'23:59'}))))continue;
       const busy=await Room.find({date:{$in:lessons.map(l=>l.date)},period:{$gte:fromPeriod,$lte:fromPeriod+1}}).session(tx).lean();
       if(busy.some(r=>r._id.startsWith(`teacher:${teacher._id}:`)))continue;
       const room=rooms.find(r=>!busy.some(x=>x.room===r));
       if(room){chosen={...b,room,lessons};break;}
      }if(chosen)break;
     }
    }
    if(!chosen)throw Error('Không tìm được lịch/phòng trống');
    const course=new Course({...chosen,teacherID:teacher._id,teacherName:teacher.name,title,subject,description:`${marker}\nKhóa học ${subject} do ${teacher.name} hướng dẫn. Học trong 4 tuần, kết hợp lý thuyết, bài tập thực hành và nhận xét cuối khóa. Dành cho sinh viên muốn củng cố kiến thức và vận dụng vào thực tế.`,roadmap:topics.split('|').map((t,j)=>`Tuần ${j+1}: ${t}`).join('\n'),fee:300+(i%6)*100,rate:0,capacity:15+(i%3)*5,status,students:[],fishStudents:[]});
    if(apply){
     await course.save({session:tx});
     if(status==='published'){
      const docs=[];
      for(const l of course.lessons)for(let p=l.fromPeriod;p<=l.toPeriod;p++){
       const common={courseID:course._id,teacherID:teacher._id,date:l.date,period:p};
       docs.push({...common,_id:`${course.room}:${l.date}:${p}`,room:course.room},{...common,_id:`teacher:${teacher._id}:${l.date}:${p}`,room:''});
      }
      await Room.insertMany(docs,{session:tx});
     }
    }
    return `${status} | ${chosen.room} | ${chosen.startDate}`;
   });
   if(result==='exists'){skipped++;console.log('Đã tồn tại:',title);}else{created++;console.log(apply?'Đã tạo:':'Dự kiến:',title,result);}
  }catch(e){failed++;console.error('Lỗi:',title,e.message);}finally{await tx.endSession();}
 }
 console.log(`\n${apply?'Đã tạo':'Dự kiến tạo'}: ${created}; Bỏ qua: ${skipped}; Lỗi: ${failed}`);
 if(!apply)console.log('Chế độ xem trước, chưa ghi dữ liệu. Thêm --apply để tạo. Lịch sẽ được kiểm tra lại khi ghi.');
 if(failed)process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>m.disconnect());
