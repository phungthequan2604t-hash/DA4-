import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiRequest } from "../utils/api";
import { getRoleFromToken } from "../utils/api";

export default function SessionRoom() {
  const { id } = useParams(); const role = getRoleFromToken();
  const [room, setRoom] = useState(""); const [notes, setNotes] = useState(""); const [message, setMessage] = useState("");
  useEffect(() => { let live = true; apiRequest(`/api/v1/learning/sessions/${id}/room`).then(r => { if (!live) return; if (r.success) { setRoom(r.data.roomUrl); setNotes(r.data.notes || ""); } else setMessage(r.message); }); return () => { live = false; }; }, [id]);
  const act = async (action) => { const r = await apiRequest(`/api/v1/learning/sessions/${id}/attendance`, { method: "POST", body: JSON.stringify({ action }) }); setMessage(r.success ? "Điểm danh đã cập nhật." : r.message); };
  const saveNotes = async () => { const r = await apiRequest(`/api/v1/learning/sessions/${id}/notes`, { method: "PATCH", body: JSON.stringify({ notes }) }); setMessage(r.success ? "Đã lưu ghi chú." : r.message); };
  return <main className="container py-3"><h1 className="h3">Phòng học trực tuyến</h1>{message && <div className="alert alert-info">{message}</div>}<div className="d-flex gap-2 flex-wrap mb-3">{role === "teacher" ? <><button className="btn btn-primary" onClick={() => act("start")}>Bắt đầu buổi học</button><button className="btn btn-outline-primary" onClick={() => act("end")}>Kết thúc buổi học</button></> : <><button className="btn btn-primary" onClick={() => act("join")}>Xác nhận tham gia</button><button className="btn btn-outline-primary" onClick={() => act("confirm")}>Xác nhận hoàn thành</button></>}</div>{room ? <iframe title="Jitsi video classroom" src={room} allow="camera; microphone; display-capture; fullscreen; speaker-selection" style={{ width: "100%", height: "65vh", border: 0, borderRadius: 12 }} /> : <p>Phòng được mở khi gia sư đã xác nhận lịch.</p>}<section className="card card-body mt-3"><label htmlFor="lesson-notes" className="form-label">Ghi chú bài học</label><textarea id="lesson-notes" className="form-control" rows="5" value={notes} onChange={e => setNotes(e.target.value)} /><button className="btn btn-secondary mt-2 align-self-start" onClick={saveNotes}>Lưu ghi chú</button><small className="text-muted mt-2">Video, micro, camera và chia sẻ màn hình do Jitsi Meet cung cấp. Quyền whiteboard phụ thuộc cấu hình/phòng của nhà cung cấp.</small></section></main>;
}
