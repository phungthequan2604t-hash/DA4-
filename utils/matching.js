function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function matchesTeacherTag(teacher, value) {
  const query = normalizeText(value);
  if (!query) return false;
  return [...(teacher.tags || []), ...(teacher.subjects || []), teacher.speciality]
    .map(normalizeText)
    .some(t => t && (t === query || t.includes(query) || query.includes(t)));
}

function tokenizeKeywords(values) {
  const result = [];
  for (const item of values) {
    const clean = String(item || "").trim();
    if (!clean) continue;
    result.push(clean);
  }
  return [...new Set(result)];
}

/**
 * Analyze student survey answers and convert them into standardized learning tags.
 */
function analyzeSurveyToTags(surveyAnswers = {}, systemTags = []) {
  const subjects = Array.isArray(surveyAnswers.subjects)
    ? surveyAnswers.subjects
    : typeof surveyAnswers.subjects === "string"
    ? surveyAnswers.subjects.split(",")
    : [];

  const cleanSubjects = tokenizeKeywords(subjects);
  const goal = String(surveyAnswers.goal || "").trim();
  const level = String(surveyAnswers.level || "").trim();
  const extraNotes = String(surveyAnswers.extraNotes || "").trim();

  const searchBlob = normalizeText([...cleanSubjects, goal, level, extraNotes].join(" "));
  const normalizedSubjects = cleanSubjects.map(normalizeText);

  const matchedTags = [];

  for (const tag of systemTags) {
    const tagNameNorm = normalizeText(tag.name);
    const tagSubjectNorm = normalizeText(tag.subject);
    const tagDescNorm = normalizeText(tag.description);

    const isDirectSubjectMatch = normalizedSubjects.some(
      (subj) =>
        subj &&
        (tagNameNorm.includes(subj) ||
          subj.includes(tagNameNorm) ||
          (tagSubjectNorm && subj.includes(tagSubjectNorm)))
    );

    const isBlobMatch =
      (tagNameNorm && searchBlob.includes(tagNameNorm)) ||
      (tagSubjectNorm && searchBlob.includes(tagSubjectNorm)) ||
      (tagDescNorm &&
        normalizedSubjects.some((subj) => subj.length >= 2 && tagDescNorm.includes(subj)));

    if (isDirectSubjectMatch || isBlobMatch) {
      matchedTags.push(tag.name);
    }
  }

  for (const subj of cleanSubjects) {
    const subjNorm = normalizeText(subj);
    const alreadyCovered = matchedTags.some((t) => {
      const tn = normalizeText(t);
      return tn === subjNorm || tn.includes(subjNorm) || subjNorm.includes(tn);
    });
    if (!alreadyCovered) {
      matchedTags.push(subj);
    }
  }

  return [...new Set(matchedTags)];
}

/**
 * Compute transparent 0-100 suitability score with detailed criteria breakdown.
 */
function scoreTeacherForStudent(teacher, student) {
  const studentTags = tokenizeKeywords([
    ...(Array.isArray(student?.learningTags) ? student.learningTags : []),
    ...(Array.isArray(student?.desiredSubjects) ? student.desiredSubjects : []),
  ]);

  const teacherTagPool = tokenizeKeywords([
    ...(Array.isArray(teacher?.tags) ? teacher.tags : []),
    ...(Array.isArray(teacher?.subjects) ? teacher.subjects : []),
    teacher?.speciality || "",
  ]);

  const teacherNormPool = teacherTagPool.map(normalizeText);
  const matchedTags = [];

  for (const sTag of studentTags) {
    const sNorm = normalizeText(sTag);
    if (!sNorm) continue;
    const hit = teacherTagPool.find((_, idx) => {
      const tNorm = teacherNormPool[idx];
      return tNorm && (tNorm === sNorm || tNorm.includes(sNorm) || sNorm.includes(tNorm));
    });
    if (hit) {
      matchedTags.push(sTag);
    }
  }

  const reasons = [];

  // 1. Tag & môn học / chuyên môn (tối đa 45 điểm)
  let tagScore = 0;
  if (studentTags.length > 0) {
    tagScore = Math.round((matchedTags.length / studentTags.length) * 45);
    if (matchedTags.length > 0) {
      reasons.push(`Khớp ${matchedTags.length}/${studentTags.length} Tag nhu cầu`);
    }
  } else {
    tagScore = teacherTagPool.length > 0 ? 22 : 12;
  }

  // 2. Trình độ, mục tiêu & kinh nghiệm (tối đa 15 điểm)
  let profileScore = 0;
  const degreeNorm = normalizeText(teacher?.degree);
  const expNorm = normalizeText(teacher?.experience);
  const levelNorm = normalizeText(student?.gradeLevel || student?.surveyAnswers?.level);
  if (degreeNorm) profileScore += 6;
  if (expNorm) profileScore += 6;
  if (levelNorm && (normalizeText(teacher?.bio).includes(levelNorm) || degreeNorm)) {
    profileScore += 3;
  }
  if (profileScore >= 12) {
    reasons.push("Hồ sơ trình độ & kinh nghiệm đầy đủ");
  }

  // 3. Hình thức học Online/Offline (tối đa 15 điểm)
  let modeScore = 0;
  const prefMode = student?.preferredMode || "both";
  const teacherMode = teacher?.teachingMode || "both";
  if (prefMode === "both" || teacherMode === "both" || prefMode === teacherMode) {
    modeScore = 15;
    reasons.push("Phù hợp hình thức học");
  }

  // 4. Lịch rảnh đáp ứng (tối đa 10 điểm)
  let scheduleScore = 0;
  const prefDays = Array.isArray(student?.preferredSchedule?.days)
    ? student.preferredSchedule.days.map(normalizeText)
    : [];
  const teacherDays = Array.isArray(teacher?.availability)
    ? teacher.availability.map((slot) => normalizeText(slot.dayOfWeek))
    : [];
  let scheduleMatches = true;

  if (prefDays.length > 0 && teacherDays.length > 0) {
    const dayHits = prefDays.filter((d) => teacherDays.includes(d)).length;
    if (dayHits > 0) {
      scheduleScore = Math.min(10, Math.round((dayHits / prefDays.length) * 10));
      reasons.push(`Trùng ${dayHits} ngày rảnh`);
    } else {
      scheduleMatches = false;
    }
  } else if (teacherDays.length > 0) {
    scheduleScore = 7;
  }

  // 5. Học phí & Đánh giá (tối đa 15 điểm: 7 học phí + 8 đánh giá)
  let feeScore = 0;
  const maxFee = Number(student?.surveyAnswers?.maxFee || 0);
  const teacherFee = Number(teacher?.hourlyRate || 0);
  if (maxFee > 0) {
    if (teacherFee === 0 || teacherFee <= maxFee) {
      feeScore = 7;
      reasons.push("Học phí trong ngân sách");
    }
  } else {
    feeScore = 5;
  }

  let ratingScore = 3;
  const ratingAvg = Number(teacher?.ratingAverage || 0);
  if (ratingAvg > 0) {
    ratingScore = Math.round((ratingAvg / 5) * 8);
    reasons.push(`Đánh giá ${ratingAvg.toFixed(1)}★`);
  }

  const totalScore = Math.min(
    100,
    Math.max(0, tagScore + profileScore + modeScore + scheduleScore + feeScore + ratingScore)
  );

  return {
    matchScore: totalScore,
    matchedTags: [...new Set(matchedTags)],
    matchReasons: reasons,
    scheduleMatches,
    scoreBreakdown: {
      tagScore,
      profileScore,
      modeScore,
      scheduleScore,
      feeAndRatingScore: feeScore + ratingScore,
    },
  };
}

module.exports = {
  matchesTeacherTag,
  normalizeText,
  analyzeSurveyToTags,
  scoreTeacherForStudent,
};
