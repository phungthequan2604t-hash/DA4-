import React, { useState } from "react";

const iso = (d) => d.toISOString().slice(0, 10);
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

const PERIOD_TIMES = [
  { id: 1, start: "07:00", end: "07:50" },
  { id: 2, start: "08:00", end: "08:50" },
  { id: 3, start: "09:00", end: "09:50" },
  { id: 4, start: "10:00", end: "10:50" },
  { id: 5, start: "11:00", end: "11:50" },
  { id: 6, start: "13:00", end: "13:50" },
  { id: 7, start: "14:00", end: "14:50" },
  { id: 8, start: "15:00", end: "15:50" },
  { id: 9, start: "16:00", end: "16:50" },
  { id: 10, start: "17:00", end: "17:50" },
  { id: 11, start: "18:00", end: "18:50" },
  { id: 12, start: "19:00", end: "19:50" },
  { id: 13, start: "20:00", end: "20:50" },
  { id: 14, start: "21:00", end: "21:50" },
  { id: 15, start: "22:00", end: "22:50" },
];

function getShiftAndPeriods(startTime, endTime) {
  const startIdx = PERIOD_TIMES.findIndex((p) => p.start === startTime);
  const endIdx = PERIOD_TIMES.findIndex((p) => p.end === endTime);
  if (startIdx >= 0 && endIdx >= startIdx) {
    return {
      fromPeriod: startIdx + 1,
      toPeriod: endIdx + 1,
      shiftIndex: Math.floor(startIdx / 5),
    };
  }
  const hour = Number(String(startTime || "07:00").split(":")[0]);
  const shiftIndex = hour < 12 ? 0 : hour < 18 ? 1 : 2;
  return {
    fromPeriod: null,
    toPeriod: null,
    shiftIndex,
  };
}

export default function WeeklySchedule({ courses = [], sessions = [], viewerRole = "student" }) {
  const [day, D] = useState(today);
  const [selected, S] = useState(null);
  const start = new Date(day + "T12:00:00Z");
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return iso(d);
  });
  const move = (n) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + n * 7);
    D(iso(d));
    S(null);
  };

  const courseEvents = courses.flatMap((c) =>
    (c.lessons || []).map((l) => ({
      ...l,
      shiftIndex: Math.floor((l.fromPeriod - 1) / 5),
      sortKey: l.fromPeriod || 0,
      title: c.title,
      teacher: c.teacherName,
      personLabel: "GV",
      room: c.room,
      courseID: c._id,
      kind: "course",
    }))
  );

  const sessionEvents = sessions
    .filter((s) => s.status === "accepted" || s.status === "confirmed")
    .map((s) => {
      const eventDate = s.date || String(s.scheduleDateTime || "").slice(0, 10);
      const startTime =
        s.startTime || String(s.scheduleDateTime || "").split("T")[1]?.slice(0, 5) || "";
      const endTime = s.endTime || "";
      const { fromPeriod, toPeriod, shiftIndex } = getShiftAndPeriods(startTime, endTime);
      return {
        _id: s._id,
        date: eventDate,
        startTime,
        endTime,
        fromPeriod,
        toPeriod,
        shiftIndex,
        sortKey: fromPeriod || Number(startTime.replace(":", "")) || 0,
        title: s.subject || "Lịch học 1:1",
        teacher:
          viewerRole === "teacher"
            ? s.studentID?.name || "Sinh viên"
            : s.teacherID?.name || "Gia sư",
        personLabel: viewerRole === "teacher" ? "SV" : "GV",
        room: s.teachingMode === "offline" ? "Trực tiếp" : "Trực tuyến (1:1)",
        courseID: `session-${s._id}`,
        kind: "session",
      };
    });

  const events = [...courseEvents, ...sessionEvents];

  return (
    <section className="border rounded p-3 mb-3">
      <h5>Lịch học theo tuần</h5>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <input
          type="date"
          value={day}
          onChange={(e) => {
            if (e.target.value) {
              D(e.target.value);
              S(null);
            }
          }}
        />
        <button
          className="btn btn-outline-primary"
          onClick={() => {
            D(today());
            S(null);
          }}
        >
          Hiện tại
        </button>
        <button className="btn btn-outline-primary" onClick={() => move(-1)}>
          ‹ Trở về
        </button>
        <button className="btn btn-outline-primary" onClick={() => move(1)}>
          Tiếp ›
        </button>
        <button className="btn btn-outline-primary" onClick={() => window.print()}>
          In lịch
        </button>
      </div>
      <div className="table-responsive">
        <table className="table table-bordered" style={{ minWidth: 900, tableLayout: "fixed" }}>
          <thead>
            <tr>
              <th style={{ width: 75 }}>Ca học</th>
              {dates.map((d, i) => (
                <th key={d} className="text-center text-primary">
                  {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"][i]}
                  <br />
                  {d.split("-").reverse().join("/")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {["Sáng", "Chiều", "Tối"].map((shift, i) => (
              <tr key={shift}>
                <th className="align-middle" style={{ background: "#fef9c3", color: "#334155" }}>
                  {shift}
                </th>
                {dates.map((d) => (
                  <td key={d} style={{ height: 115, verticalAlign: "top" }}>
                    {events
                      .filter((e) => e.date === d && e.shiftIndex === i)
                      .sort((a, b) => a.sortKey - b.sortKey)
                      .map((e, j) => (
                        <button
                          key={e.courseID + "-" + j}
                          className="btn text-start w-100 mb-1"
                          style={{
                            background: e.kind === "session" ? "#dcfce7" : "#dbeafe",
                            color: e.kind === "session" ? "#166534" : "#16466b",
                            fontSize: 12,
                          }}
                          onClick={() => S(e)}
                        >
                          <strong>{e.title}</strong>
                          <br />
                          {e.fromPeriod && e.toPeriod
                            ? `Tiết ${e.fromPeriod}–${e.toPeriod}`
                            : `${e.startTime}${e.endTime ? `–${e.endTime}` : ""}`}
                          <br />
                          {e.kind === "session" ? `Hình thức: ${e.room}` : `Phòng: ${e.room}`}
                          <br />
                          {e.personLabel || "GV"}: {e.teacher}
                        </button>
                      ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <div className="alert alert-info">
          <button className="btn-close float-end" onClick={() => S(null)} />
          <strong>{selected.title}</strong>
          <br />
          {selected.date} · {selected.startTime}
          {selected.endTime ? `–${selected.endTime}` : ""} ·{" "}
          {selected.kind === "session" ? selected.room : `Phòng ${selected.room}`} ·{" "}
          {selected.teacher}
        </div>
      )}
    </section>
  );
}
