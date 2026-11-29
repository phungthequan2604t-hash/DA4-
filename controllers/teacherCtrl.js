const Teacher = require("../models/teacherModel.js");
const Session = require("../models/sessionModel.js");
const Student = require("../models/studentModel.js");
const Tag = require("../models/tagModel.js");
const Notification = require("../models/notificationModel.js");

function normalizeStringArray(input) {
  if (Array.isArray(input)) {
    return [...new Set(input.map((item) => String(item || "").trim()).filter(Boolean))];
  }
  if (typeof input === "string") {
    return [
      ...new Set(
        input
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      ),
    ];
  }
  return [];
}

const mongoose = require('mongoose');
const RoomBooking = require('../models/roomBookingModel');
const {rooms,normalize} = require('../utils/periods');
async function roomList(req,res){try{const {date,fromPeriod,toPeriod}=req.query;const s=normalize({date,fromPeriod,toPeriod,room:rooms[0]});const q=String(req.query.q||'').toUpperCase();const matches=rooms.filter(r=>r.includes(q));const page=Math.min(Math.max(1,Number.parseInt(req.query.page)||1),Math.max(1,Math.ceil(matches.length/6)));const occupied=await RoomBooking.find({date:s.date,period:{$gte:s.fromPeriod,$lte:s.toPeriod}}).lean();const busy=new Set(occupied.map(x=>x.room));res.json({success:true,data:{rooms:matches.slice((page-1)*6,page*6).map(room=>({room,busy:busy.has(room)})),total:matches.length,page,free:rooms.filter(r=>!busy.has(r)).length,count:rooms.length}});}catch(e){res.status(400).json({success:false,message:e.message});}}
exports.roomList=roomList;
function normalizeAvailability(slots) {
  if (!Array.isArray(slots)) return [];
  return slots
    .filter((slot) => slot && slot.dayOfWeek && slot.startTime && slot.endTime)
    .map((slot) => ({
      dayOfWeek: String(slot.dayOfWeek).trim(),
      startTime: String(slot.startTime).trim(),
      endTime: String(slot.endTime).trim(),
      note: String(slot.note || "").trim(),
    }));
}

const getTeacherDashboardController = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const [teacher, appointments] = await Promise.all([
      Teacher.findById(teacherId).select("-password").lean(),
      Session.find({ teacherID: teacherId })
        .populate("studentID", "name email phone studentCode")
        .sort({ scheduleDateTime: 1 })
        .lean(),
    ]);

    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy thông tin giảng viên",
      });
    }

    const summary = {
      total: appointments.length,
      pending: appointments.filter((a) => a.status === "pending").length,
      accepted: appointments.filter((a) => a.status === "accepted").length,
      completed: appointments.filter((a) => a.status === "completed").length,
      rejected: appointments.filter((a) => a.status === "rejected").length,
      cancelled: appointments.filter((a) => a.status === "cancelled").length,
    };

    const upcomingAppointments = appointments
      .filter((a) => a.status === "accepted" || a.status === "pending")
      .slice(0, 5);

    const recentHistory = [...appointments]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6);

    return res.status(200).send({
      success: true,
      data: {
        teacher,
        summary,
        upcomingAppointments,
        recentHistory,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải bảng điều khiển giảng viên",
    });
  }
};

const getTeacherProfileController = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.user.id).select("-password").lean();
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ giảng viên",
      });
    }
    return res.status(200).send({
      success: true,
      data: teacher,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải hồ sơ giảng viên",
    });
  }
};

const updateTeacherProfileController = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.user.id);
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy hồ sơ giảng viên",
      });
    }

    const {
      name,
      avatar,
      phone,
      degree,
      speciality,
      subjects,
      experience,
      hourlyRate,
      teachingMode,
      bio,
      availability,
      tags,
    } = req.body;

    if (name !== undefined && String(name).trim()) {
      teacher.name = String(name).trim();
    }
    if (avatar !== undefined) teacher.avatar = String(avatar).trim();
    if (phone !== undefined) teacher.phone = String(phone).trim();
    if (degree !== undefined) teacher.degree = String(degree).trim();
    if (speciality !== undefined) teacher.speciality = String(speciality).trim();
    if (subjects !== undefined) teacher.subjects = normalizeStringArray(subjects);
    if (experience !== undefined) teacher.experience = String(experience).trim();
    if (hourlyRate !== undefined) {
      const fee = Number(hourlyRate);
      teacher.hourlyRate = Number.isFinite(fee) && fee >= 0 ? fee : 0;
    }
    if (["online", "offline", "both", ""].includes(teachingMode)) {
      teacher.teachingMode = teachingMode;
    }
    if (bio !== undefined) teacher.bio = String(bio).trim();
    if (availability !== undefined) {
      if (!Array.isArray(availability)) return res.status(400).json({success:false,message:'Lịch không hợp lệ'});
      const old=teacher.availability.map(s=>s.toObject());
      let next;
      try {next=availability.map(s=>s.date?normalize(s,false):old.find(o=>!o.date&&o.dayOfWeek===s.dayOfWeek&&o.startTime===s.startTime&&o.endTime===s.endTime)).filter(Boolean);} catch(e){return res.status(400).json({success:false,message:e.message});}
      const keys=new Set();const docs=[];
      for(const s of next.filter(s=>s.date)){
        if(!old.some(o=>o.date===s.date&&o.fromPeriod===s.fromPeriod&&o.toPeriod===s.toPeriod)&&new Date(`${s.date}T${s.startTime}:00+07:00`)<=new Date())return res.status(400).json({success:false,message:'Không thể mở lịch trong quá khứ'});
        for(let i=s.fromPeriod;i<=s.toPeriod;i++){const key=`${s.date}:${i}`;if(keys.has(key))return res.status(409).json({success:false,message:'Trùng lịch gia sư'});keys.add(key);docs.push({_id:`${s.room}:${key}`,teacherID:teacher._id,room:s.room,date:s.date,period:i});}
      }
      const active=await Session.find({teacherID:teacher._id,status:{$in:['pending','accepted','confirmed']}}).lean();
      for(const a of active){const date=a.date||String(a.scheduleDateTime).split('T')[0];const start=a.startTime||String(a.scheduleDateTime).split('T')[1]?.slice(0,5);const end=a.endTime||start;const prior=old.find(s=>s.date===date&&s.startTime<=start&&s.endTime>=end);if(prior&&!next.some(s=>s.date===date&&s.startTime<=start&&s.endTime>=end))return res.status(409).json({success:false,message:'Không thể xóa hoặc đổi phòng của lịch đã có học viên'});}
      teacher.availability=next;
      teacher.$locals.roomDocs=docs;
    }
    if (tags !== undefined) {
      const requestedTags = normalizeStringArray(tags);
      const activeTags = await Tag.find({ isActive: true }).select("name").lean();
      if (activeTags.length > 0) {
        const activeSet = new Set(activeTags.map((t) => t.name));
        teacher.tags = requestedTags.filter((nameItem) => activeSet.has(nameItem));
      } else {
        teacher.tags = requestedTags;
      }
    }

    if(availability!==undefined){const tx=await mongoose.startSession();try{await tx.withTransaction(async()=>{await RoomBooking.deleteMany({teacherID:teacher._id,courseID:{$exists:false}}).session(tx);await teacher.save({session:tx});});}catch(e){if(e.code===11000)return res.status(409).json({success:false,message:'Phòng đã được gia sư khác đặt. Vui lòng chọn lại.'});throw e;}finally{await tx.endSession();}}else await teacher.save();

    const safeTeacher = teacher.toObject();
    delete safeTeacher.password;

    return res.status(200).send({
      success: true,
      message: "Cập nhật hồ sơ giảng viên thành công",
      data: safeTeacher,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật hồ sơ giảng viên",
    });
  }
};

const getTeacherAppointmentsController = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const status = String(req.query.status || "all");
    const date = String(req.query.date || "").trim();
    const search = String(req.query.search || "").trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = { teacherID: teacherId };
    if (status !== "all") {
      filter.status = status;
    }
    if (date) {
      filter.scheduleDateTime = { $regex: `^${date}` };
    }
    if (search) {
      const matchedStudents = await Student.find({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();
      filter.$or = [
        { studentID: { $in: matchedStudents.map((s) => s._id) } },
        { subject: { $regex: search, $options: "i" } },
      ];
    }

    const [items, total] = await Promise.all([
      Session.find(filter)
        .populate("studentID", "name email phone studentCode major")
        .sort({ scheduleDateTime: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Session.countDocuments(filter),
    ]);

    return res.status(200).send({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách lịch hẹn của giảng viên",
    });
  }
};

const updateTeacherAppointmentStatusController = async (req, res) => {
  try {
    const appointmentId = req.params.id || req.body._id;
    const { status } = req.body;
    const allowedStatuses = ["accepted", "rejected", "completed", "cancelled"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).send({
        success: false,
        message: "Trạng thái lịch hẹn không hợp lệ",
      });
    }

    const appointment = await Session.findById(appointmentId);
    if (!appointment) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    if (String(appointment.teacherID) !== String(req.user.id)) {
      return res.status(403).send({
        success: false,
        message: "Bạn không có quyền thao tác lịch hẹn của giảng viên khác",
      });
    }

    appointment.status = status;
    await require("../utils/fish").saveAppointment(appointment);

    const teacher = await Teacher.findById(req.user.id).select("name").lean();
    const statusMessages = {
      accepted: {
        title: "Lịch hẹn đã được xác nhận",
        message: `Giảng viên ${teacher?.name || ""} đã xác nhận lịch hẹn lúc ${appointment.scheduleDateTime}.`,
      },
      rejected: {
        title: "Lịch hẹn đã bị từ chối",
        message: `Giảng viên ${teacher?.name || ""} đã từ chối lịch hẹn lúc ${appointment.scheduleDateTime}.`,
      },
      completed: {
        title: "Buổi học đã hoàn thành",
        message: `Buổi học với giảng viên ${teacher?.name || ""} đã hoàn thành. Bạn có thể gửi đánh giá ngay.`,
      },
      cancelled: {
        title: "Lịch hẹn đã bị hủy",
        message: `Giảng viên ${teacher?.name || ""} đã hủy lịch hẹn lúc ${appointment.scheduleDateTime}.`,
      },
    };

    if (statusMessages[status]) {
      await Notification.create({
        recipientId: appointment.studentID,
        recipientRole: "student",
        title: statusMessages[status].title,
        message: statusMessages[status].message,
        type: "appointment",
        relatedId: appointment._id,
      });
    }

    return res.status(200).send({
      success: true,
      message: "Appointment Status Updated",
      data: appointment,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: error.message || "Không thể cập nhật lịch hẹn",
    });
  }
};

const getTeacherTagsController = async (req, res) => {
  try {
    const [teacher, systemTags] = await Promise.all([
      Teacher.findById(req.user.id).select("tags subjects speciality").lean(),
      Tag.find({ isActive: true }).sort({ name: 1 }).lean(),
    ]);

    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy giảng viên",
      });
    }

    const keywords = [
      teacher.speciality || "",
      ...(Array.isArray(teacher.subjects) ? teacher.subjects : []),
    ]
      .map((s) => s.toLowerCase().trim())
      .filter(Boolean);

    const suggestedTags = systemTags
      .filter((tag) => {
        const target = `${tag.name} ${tag.subject} ${tag.description}`.toLowerCase();
        return keywords.some((kw) => target.includes(kw) || kw.includes(tag.name.toLowerCase()));
      })
      .map((t) => t.name);

    return res.status(200).send({
      success: true,
      data: {
        assignedTags: teacher.tags || [],
        suggestedTags,
        availableTags: systemTags,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể tải danh sách Tag",
    });
  }
};

const updateTeacherTagsController = async (req, res) => {
  try {
    const requestedTags = normalizeStringArray(req.body.tags);
    const activeTags = await Tag.find({ isActive: true }).select("name").lean();
    const activeSet = new Set(activeTags.map((t) => t.name));

    const validTags =
      activeTags.length > 0
        ? requestedTags.filter((tagName) => activeSet.has(tagName))
        : requestedTags;

    const teacher = await Teacher.findByIdAndUpdate(
      req.user.id,
      { tags: validTags },
      { new: true }
    ).select("-password");

    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy giảng viên",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Cập nhật Tag hồ sơ giảng viên thành công",
      data: {
        tags: teacher.tags,
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Không thể cập nhật Tag hồ sơ",
    });
  }
};

const getTeacherByIdCompatController = async (req, res) => {
  try {
    const requestedId = req.body.teacherID || req.user.id;
    if (String(requestedId) !== String(req.user.id)) {
      return res.status(403).send({
        success: false,
        message: "Bạn chỉ được xem dữ liệu hồ sơ của chính mình",
      });
    }

    const teacher = await Teacher.findById(req.user.id).select("-password").lean();
    if (!teacher) {
      return res.status(404).send({
        success: false,
        message: "Không tìm thấy giảng viên",
      });
    }

    const appointments = await Session.find({
      teacherID: req.user.id,
    }).sort({ scheduleDateTime: 1 });

    return res.status(200).send({
      success: true,
      data: {
        id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        speciality: teacher.speciality,
        subjects: teacher.subjects || [],
        tags: teacher.tags || [],
        degree: teacher.degree || "",
        experience: teacher.experience || "",
        teachingMode: teacher.teachingMode || "both",
        availability: teacher.availability || [],
        appointmentsList: appointments,
      },
    });
  } catch (error) {
    return res.status(500).send({
      message: "Error getting teacher info",
      success: false,
    });
  }
};

module.exports = {
  getTeacherDashboardController,
  getTeacherProfileController,
  updateTeacherProfileController,
  getTeacherAppointmentsController,
  updateTeacherAppointmentStatusController,
  getTeacherTagsController,
  updateTeacherTagsController,
  getTeacherByIdCompatController,
};

module.exports.roomList=roomList;
