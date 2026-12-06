import fs from "fs";
import path from "path";
import crypto from "crypto";
import { SupabaseClient } from "@supabase/supabase-js";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import type {
  AiTeachingGeneration,
  AssignmentSubmission,
  CommunicationMessage,
  LearningGroup,
  ObjectiveBreakdownItem,
  ObjectiveQuestion,
  SharedResourceItem,
  TeacherAssignment,
  TeacherClassroom,
  TeacherPortalModuleId,
  TeacherPortalWorkspace,
  TeacherProfileData,
  TeacherStudentRecord,
  TeachingActivityEntry,
  UpcomingLesson,
} from "../shared/teacherPortalTypes";
import { isTeacherLoginEmail } from "../shared/teacherAuth";

function getSafeUserId(userId: string): string {
  const cleaned = String(userId || "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 96);
  if (!cleaned) {
    throw new Error("Invalid teacher user ID.");
  }
  return cleaned;
}

function getWorkspaceFilePath(uploadsDir: string, userId: string): string {
  const safeId = getSafeUserId(userId);
  const baseDir = path.resolve(uploadsDir, "teacher-portal");
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const resolved = path.resolve(baseDir, `${safeId}.json`);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Unsafe teacher workspace path.");
  }
  return resolved;
}

function addDaysIso(daysFromNow: number, hour = 9, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function addHoursAgoIso(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
}

export function gradeObjectiveSubmission(
  questions: ObjectiveQuestion[],
  answers: number[]
): {
  objectiveScore: number;
  objectiveMaxScore: number;
  objectiveBreakdown: ObjectiveBreakdownItem[];
} {
  let objectiveScore = 0;
  let objectiveMaxScore = 0;
  const objectiveBreakdown: ObjectiveBreakdownItem[] = [];

  questions.forEach((q, idx) => {
    const pts = Math.max(1, Number(q.points) || 1);
    objectiveMaxScore += pts;
    const selectedIndex = typeof answers[idx] === "number" ? answers[idx] : -1;
    const correct = selectedIndex === q.correctIndex;
    const pointsAwarded = correct ? pts : 0;
    objectiveScore += pointsAwarded;
    objectiveBreakdown.push({
      questionId: q.id,
      correct,
      selectedIndex,
      correctIndex: q.correctIndex,
      pointsAwarded,
    });
  });

  return { objectiveScore, objectiveMaxScore, objectiveBreakdown };
}

function buildInitialTeacherWorkspace(
  teacherId: string,
  userEmail?: string,
  userName?: string,
  existingProfile?: any
): TeacherPortalWorkspace {
  const isAlex = isTeacherLoginEmail(userEmail);
  const resolvedName =
    (existingProfile?.full_name && existingProfile.full_name !== "Edu AI Scholar"
      ? existingProfile.full_name
      : null) ||
    (isAlex ? "Teacher Alex" : userName || (userEmail ? userEmail.split("@")[0] : "Faculty Educator"));

  const resolvedSchool =
    existingProfile?.institution && !String(existingProfile.institution).includes("Edu AI")
      ? existingProfile.institution
      : isAlex
      ? "Bluestate Academy"
      : "EduAI Partner School";

  const parsedSubjects =
    typeof existingProfile?.subjects === "string" && existingProfile.subjects.trim()
      ? existingProfile.subjects
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean)
      : ["Physics", "Chemistry", "Mathematics", "Integrated Science"];

  const profile: TeacherProfileData = {
    fullName: resolvedName,
    email: userEmail || "teacheralex.bluestate@eduai.com",
    title: existingProfile?.title || "Senior STEM Educator",
    qualification: "B.Ed (Science · Physics & Chemistry) · TSC Certified",
    tscNumber: isAlex ? "TSC-KE-482910" : "TSC-EDU-10482",
    assignedSchool: resolvedSchool,
    department: "Science & Applied Mathematics",
    assignedSubjects: parsedSubjects,
    curriculumFocus: "CBC & KCSE",
    bio:
      existingProfile?.bio ||
      "Guiding Kenyan CBC Junior/Senior School and KCSE candidates through concept-first laboratory inquiry, visual problem-solving, and structured exam mastery.",
    settings: {
      emailNotifications: true,
      autoGradeObjective: true,
      parentDigestWeekly: true,
      aiGroundingStrict: true,
    },
  };

  const clsPhysId = "cls_form3_physics";
  const clsChemId = "cls_form4_chemistry";
  const clsIntSciId = "cls_grade9_intsci";

  const classrooms: TeacherClassroom[] = [
    {
      id: clsPhysId,
      name: "Form 3 North · Physics",
      subject: "Physics",
      gradeOrForm: "Form 3",
      curriculum: "KCSE",
      schedule: "Mon · Wed · Fri · 08:20",
      room: "Lab B2",
      averageScore: 76,
      attendanceRate: 94,
      groups: [
        {
          id: "grp_p3_accel",
          name: "Optics & Mechanics Olympiad",
          focus: "Accelerated",
          description: "Extension problem sets on Newton's laws, vectors, and refraction derivation.",
          studentIds: ["stu_amara", "stu_brian"],
        },
        {
          id: "grp_p3_core",
          name: "Core Lab Mastery",
          focus: "Core",
          description: "Guided practical apparatus calibration and structured KCSE Paper 2 responses.",
          studentIds: ["stu_chebet", "stu_david"],
        },
        {
          id: "grp_p3_found",
          name: "Formula Foundations",
          focus: "Foundation",
          description: "Step-by-step SI unit conversions, vector resolution, and equation rearranging.",
          studentIds: ["stu_faith"],
        },
      ],
      lessons: [
        {
          id: "les_phys_1",
          classId: clsPhysId,
          className: "Form 3 North · Physics",
          subject: "Physics",
          topic: "Refraction of Light & Snell's Law",
          scheduledFor: addDaysIso(0, 10, 30),
          room: "Lab B2",
          durationMinutes: 60,
          status: "upcoming",
          lessonPlanReady: true,
        },
        {
          id: "les_phys_2",
          classId: clsPhysId,
          className: "Form 3 North · Physics",
          subject: "Physics",
          topic: "Linear Motion & Velocity-Time Graphs",
          scheduledFor: addDaysIso(2, 8, 20),
          room: "Lab B2",
          durationMinutes: 60,
          status: "upcoming",
          lessonPlanReady: true,
        },
      ],
    },
    {
      id: clsChemId,
      name: "Form 4 East · Chemistry",
      subject: "Chemistry",
      gradeOrForm: "Form 4",
      curriculum: "KCSE",
      schedule: "Tue · Thu · 10:40",
      room: "Chem Lab 1",
      averageScore: 71,
      attendanceRate: 92,
      groups: [
        {
          id: "grp_c4_lab",
          name: "Volumetric Titration Clinic",
          focus: "Lab",
          description: "Hands-on molarity calculations and endpoint indicator precision.",
          studentIds: ["stu_esther", "stu_george"],
        },
        {
          id: "grp_c4_found",
          name: "Stoichiometry Support Circle",
          focus: "Foundation",
          description: "Balanced ionic equations and mole-ratio bridge practice.",
          studentIds: ["stu_hassan"],
        },
      ],
      lessons: [
        {
          id: "les_chem_1",
          classId: clsChemId,
          className: "Form 4 East · Chemistry",
          subject: "Chemistry",
          topic: "Electrochemistry & Standard Electrode Potentials",
          scheduledFor: addDaysIso(1, 10, 40),
          room: "Chem Lab 1",
          durationMinutes: 80,
          status: "upcoming",
          lessonPlanReady: true,
        },
      ],
    },
    {
      id: clsIntSciId,
      name: "Grade 9 Blue · Integrated Science",
      subject: "Integrated Science",
      gradeOrForm: "Grade 9",
      curriculum: "CBC",
      schedule: "Mon · Thu · 14:00",
      room: "STEM Studio 3",
      averageScore: 81,
      attendanceRate: 96,
      groups: [
        {
          id: "grp_g9_inquiry",
          name: "CBC Strand 2 Inquiry Team",
          focus: "Core",
          description: "Mixtures, elements, and renewable energy prototype presentations.",
          studentIds: ["stu_imani", "stu_joel"],
        },
      ],
      lessons: [
        {
          id: "les_cbc_1",
          classId: clsIntSciId,
          className: "Grade 9 Blue · Integrated Science",
          subject: "Integrated Science",
          topic: "Mixtures, Elements & Simple Distillation",
          scheduledFor: addDaysIso(1, 14, 0),
          room: "STEM Studio 3",
          durationMinutes: 50,
          status: "upcoming",
          lessonPlanReady: false,
        },
      ],
    },
  ];

  const students: TeacherStudentRecord[] = [
    {
      id: "stu_amara",
      name: "Amara Wanjiku",
      email: "amara.w@bluestate.ac.ke",
      admissionNo: "BS-3014",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      groupId: "grp_p3_accel",
      groupName: "Optics & Mechanics Olympiad",
      overallProgress: 91,
      averageScore: 88,
      attendanceRate: 98,
      readingHoursWeek: 7.4,
      trendHistory: [
        { label: "Wk 1", score: 80 },
        { label: "Wk 2", score: 83 },
        { label: "Wk 3", score: 86 },
        { label: "Wk 4", score: 88 },
      ],
      topicMastery: [
        { topic: "Refraction & Snell's Law", mastery: 92 },
        { topic: "Linear Motion", mastery: 89 },
        { topic: "Newton's Laws", mastery: 86 },
        { topic: "Electrostatics", mastery: 84 },
      ],
      strengths: ["Ray diagram precision", "Algebraic derivation"],
      weaknesses: ["Experimental error propagation"],
      needsSupport: false,
      parentName: "Grace Wanjiku",
      parentEmail: "g.wanjiku@parent.bluestate.ac.ke",
      parentPhone: "+254 712 440 198",
      lastActiveAt: addHoursAgoIso(2),
    },
    {
      id: "stu_brian",
      name: "Brian Ochieng",
      email: "brian.o@bluestate.ac.ke",
      admissionNo: "BS-3021",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      groupId: "grp_p3_accel",
      groupName: "Optics & Mechanics Olympiad",
      overallProgress: 84,
      averageScore: 82,
      attendanceRate: 95,
      readingHoursWeek: 6.1,
      trendHistory: [
        { label: "Wk 1", score: 75 },
        { label: "Wk 2", score: 78 },
        { label: "Wk 3", score: 80 },
        { label: "Wk 4", score: 82 },
      ],
      topicMastery: [
        { topic: "Refraction & Snell's Law", mastery: 85 },
        { topic: "Linear Motion", mastery: 84 },
        { topic: "Newton's Laws", mastery: 79 },
        { topic: "Electrostatics", mastery: 80 },
      ],
      strengths: ["Graphical velocity analysis", "Vector decomposition"],
      weaknesses: ["Critical angle boundary conditions"],
      needsSupport: false,
      parentName: "Peter Ochieng",
      parentEmail: "p.ochieng@parent.bluestate.ac.ke",
      parentPhone: "+254 722 891 045",
      lastActiveAt: addHoursAgoIso(5),
    },
    {
      id: "stu_chebet",
      name: "Chebet Mutai",
      email: "chebet.m@bluestate.ac.ke",
      admissionNo: "BS-3042",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      groupId: "grp_p3_core",
      groupName: "Core Lab Mastery",
      overallProgress: 74,
      averageScore: 72,
      attendanceRate: 92,
      readingHoursWeek: 4.5,
      trendHistory: [
        { label: "Wk 1", score: 66 },
        { label: "Wk 2", score: 70 },
        { label: "Wk 3", score: 71 },
        { label: "Wk 4", score: 72 },
      ],
      topicMastery: [
        { topic: "Refraction & Snell's Law", mastery: 74 },
        { topic: "Linear Motion", mastery: 76 },
        { topic: "Newton's Laws", mastery: 68 },
        { topic: "Electrostatics", mastery: 70 },
      ],
      strengths: ["Conceptual lab setup", "Consistent reading pace"],
      weaknesses: ["Trigonometric refractive index problems"],
      needsSupport: false,
      parentName: "Daniel Mutai",
      parentEmail: "d.mutai@parent.bluestate.ac.ke",
      parentPhone: "+254 733 501 229",
      lastActiveAt: addHoursAgoIso(9),
    },
    {
      id: "stu_david",
      name: "David Kamau",
      email: "david.k@bluestate.ac.ke",
      admissionNo: "BS-3056",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      groupId: "grp_p3_core",
      groupName: "Core Lab Mastery",
      overallProgress: 67,
      averageScore: 68,
      attendanceRate: 89,
      readingHoursWeek: 3.8,
      trendHistory: [
        { label: "Wk 1", score: 71 },
        { label: "Wk 2", score: 70 },
        { label: "Wk 3", score: 67 },
        { label: "Wk 4", score: 68 },
      ],
      topicMastery: [
        { topic: "Refraction & Snell's Law", mastery: 69 },
        { topic: "Linear Motion", mastery: 72 },
        { topic: "Newton's Laws", mastery: 62 },
        { topic: "Electrostatics", mastery: 67 },
      ],
      strengths: ["Practical apparatus observation"],
      weaknesses: ["Multi-step kinematics word problems", "Unit conversions"],
      needsSupport: true,
      supportReason: "3% score dip over two weeks in Kinematics & Newton's Laws.",
      parentName: "Mary Kamau",
      parentEmail: "m.kamau@parent.bluestate.ac.ke",
      parentPhone: "+254 714 912 330",
      lastActiveAt: addHoursAgoIso(18),
    },
    {
      id: "stu_faith",
      name: "Faith Nyambura",
      email: "faith.n@bluestate.ac.ke",
      admissionNo: "BS-3088",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      groupId: "grp_p3_found",
      groupName: "Formula Foundations",
      overallProgress: 52,
      averageScore: 54,
      attendanceRate: 85,
      readingHoursWeek: 2.2,
      trendHistory: [
        { label: "Wk 1", score: 61 },
        { label: "Wk 2", score: 58 },
        { label: "Wk 3", score: 55 },
        { label: "Wk 4", score: 54 },
      ],
      topicMastery: [
        { topic: "Refraction & Snell's Law", mastery: 56 },
        { topic: "Linear Motion", mastery: 52 },
        { topic: "Newton's Laws", mastery: 49 },
        { topic: "Electrostatics", mastery: 59 },
      ],
      strengths: ["Qualitative circuit descriptions"],
      weaknesses: ["Formula transposition", "Graph gradient calculations"],
      needsSupport: true,
      supportReason: "Below 60% mastery threshold; requires Formula Foundations check-in.",
      parentName: "Beatrice Nyambura",
      parentEmail: "b.nyambura@parent.bluestate.ac.ke",
      parentPhone: "+254 720 672 884",
      lastActiveAt: addHoursAgoIso(32),
    },
    {
      id: "stu_esther",
      name: "Esther Achieng",
      email: "esther.a@bluestate.ac.ke",
      admissionNo: "BS-4011",
      classId: clsChemId,
      className: "Form 4 East · Chemistry",
      groupId: "grp_c4_lab",
      groupName: "Volumetric Titration Clinic",
      overallProgress: 86,
      averageScore: 84,
      attendanceRate: 97,
      readingHoursWeek: 6.8,
      trendHistory: [
        { label: "Wk 1", score: 77 },
        { label: "Wk 2", score: 80 },
        { label: "Wk 3", score: 82 },
        { label: "Wk 4", score: 84 },
      ],
      topicMastery: [
        { topic: "Mole Concept & Titration", mastery: 88 },
        { topic: "Electrochemistry", mastery: 82 },
        { topic: "Organic Chemistry II", mastery: 81 },
      ],
      strengths: ["Titration concordant readings", "Redox half-equations"],
      weaknesses: ["Enthalpy Hess's law cycle signs"],
      needsSupport: false,
      parentName: "Rose Achieng",
      parentEmail: "r.achieng@parent.bluestate.ac.ke",
      parentPhone: "+254 725 110 902",
      lastActiveAt: addHoursAgoIso(4),
    },
    {
      id: "stu_george",
      name: "George Kiprop",
      email: "george.k@bluestate.ac.ke",
      admissionNo: "BS-4027",
      classId: clsChemId,
      className: "Form 4 East · Chemistry",
      groupId: "grp_c4_lab",
      groupName: "Volumetric Titration Clinic",
      overallProgress: 76,
      averageScore: 74,
      attendanceRate: 94,
      readingHoursWeek: 4.9,
      trendHistory: [
        { label: "Wk 1", score: 69 },
        { label: "Wk 2", score: 72 },
        { label: "Wk 3", score: 73 },
        { label: "Wk 4", score: 74 },
      ],
      topicMastery: [
        { topic: "Mole Concept & Titration", mastery: 78 },
        { topic: "Electrochemistry", mastery: 73 },
        { topic: "Organic Chemistry II", mastery: 71 },
      ],
      strengths: ["Salt analysis qualitative tests"],
      weaknesses: ["Back titration molarity steps"],
      needsSupport: false,
      parentName: "Samuel Kiprop",
      parentEmail: "s.kiprop@parent.bluestate.ac.ke",
      parentPhone: "+254 711 330 741",
      lastActiveAt: addHoursAgoIso(11),
    },
    {
      id: "stu_hassan",
      name: "Hassan Mwangi",
      email: "hassan.m@bluestate.ac.ke",
      admissionNo: "BS-4039",
      classId: clsChemId,
      className: "Form 4 East · Chemistry",
      groupId: "grp_c4_found",
      groupName: "Stoichiometry Support Circle",
      overallProgress: 56,
      averageScore: 55,
      attendanceRate: 84,
      readingHoursWeek: 2.5,
      trendHistory: [
        { label: "Wk 1", score: 60 },
        { label: "Wk 2", score: 58 },
        { label: "Wk 3", score: 56 },
        { label: "Wk 4", score: 55 },
      ],
      topicMastery: [
        { topic: "Mole Concept & Titration", mastery: 52 },
        { topic: "Electrochemistry", mastery: 57 },
        { topic: "Organic Chemistry II", mastery: 56 },
      ],
      strengths: ["Periodic table group trends"],
      weaknesses: ["Balancing ionic redox equations", "Mole ratio conversions"],
      needsSupport: true,
      supportReason: "Struggling with Mole Concept & Redox balancing ahead of KCSE mocks.",
      parentName: "Halima Mwangi",
      parentEmail: "h.mwangi@parent.bluestate.ac.ke",
      parentPhone: "+254 729 618 403",
      lastActiveAt: addHoursAgoIso(27),
    },
    {
      id: "stu_imani",
      name: "Imani Njoroge",
      email: "imani.n@bluestate.ac.ke",
      admissionNo: "BS-9012",
      classId: clsIntSciId,
      className: "Grade 9 Blue · Integrated Science",
      groupId: "grp_g9_inquiry",
      groupName: "CBC Strand 2 Inquiry Team",
      overallProgress: 85,
      averageScore: 84,
      attendanceRate: 97,
      readingHoursWeek: 5.5,
      trendHistory: [
        { label: "Wk 1", score: 78 },
        { label: "Wk 2", score: 81 },
        { label: "Wk 3", score: 83 },
        { label: "Wk 4", score: 84 },
      ],
      topicMastery: [
        { topic: "Mixtures & Separation", mastery: 87 },
        { topic: "Acids, Bases & Indicators", mastery: 82 },
        { topic: "Reproduction & Living Things", mastery: 84 },
      ],
      strengths: ["CBC scientific observation logs", "Lab safety"],
      weaknesses: ["Distillation apparatus labeling"],
      needsSupport: false,
      parentName: "Grace Njoroge",
      parentEmail: "g.njoroge@parent.bluestate.ac.ke",
      parentPhone: "+254 716 804 512",
      lastActiveAt: addHoursAgoIso(6),
    },
    {
      id: "stu_joel",
      name: "Joel Barasa",
      email: "joel.b@bluestate.ac.ke",
      admissionNo: "BS-9019",
      classId: clsIntSciId,
      className: "Grade 9 Blue · Integrated Science",
      groupId: "grp_g9_inquiry",
      groupName: "CBC Strand 2 Inquiry Team",
      overallProgress: 79,
      averageScore: 78,
      attendanceRate: 95,
      readingHoursWeek: 4.3,
      trendHistory: [
        { label: "Wk 1", score: 73 },
        { label: "Wk 2", score: 75 },
        { label: "Wk 3", score: 77 },
        { label: "Wk 4", score: 78 },
      ],
      topicMastery: [
        { topic: "Mixtures & Separation", mastery: 80 },
        { topic: "Acids, Bases & Indicators", mastery: 79 },
        { topic: "Reproduction & Living Things", mastery: 75 },
      ],
      strengths: ["Group inquiry teamwork", "pH scale experiments"],
      weaknesses: ["Explaining evaporation vs fractional distillation"],
      needsSupport: false,
      parentName: "Victor Barasa",
      parentEmail: "v.barasa@parent.bluestate.ac.ke",
      parentPhone: "+254 734 210 665",
      lastActiveAt: addHoursAgoIso(10),
    },
  ];

  const physicsQuestions: ObjectiveQuestion[] = [
    {
      id: "q_phys_1",
      prompt: "According to Snell's Law, when a light ray passes from air (n = 1.00) into crown glass (n = 1.52) at an angle of incidence of 30°, the ray bends:",
      options: [
        "Away from the normal because glass has higher optical density",
        "Towards the normal because the speed of light decreases in glass",
        "Straight along the normal without changing velocity",
        "Back into air via total internal reflection",
      ],
      correctIndex: 1,
      points: 2,
      explanation: "Light slows down when entering an optically denser medium (higher n), causing it to bend towards the normal.",
    },
    {
      id: "q_phys_2",
      prompt: "What does the gradient of a velocity-time graph represent?",
      options: [
        "Total displacement",
        "Instantaneous speed",
        "Acceleration",
        "Momentum",
      ],
      correctIndex: 2,
      points: 2,
      explanation: "Acceleration equals Δv / Δt, which is the slope (gradient) of a velocity-time graph.",
    },
    {
      id: "q_phys_3",
      prompt: "If the refractive index of water is 4/3, what is the approximate critical angle for a water-air boundary?",
      options: ["32.5°", "41.8°", "48.6°", "60.0°"],
      correctIndex: 2,
      points: 2,
      explanation: "sin(C) = 1/n = 3/4 = 0.75, so C = arcsin(0.75) ≈ 48.6°.",
    },
  ];

  const assignments: TeacherAssignment[] = [
    {
      id: "asg_phys_refraction",
      title: "Optics & Kinematics Diagnostic Check",
      description: "Mixed objective mastery check plus a structured KCSE Paper 2 experimental explanation on refractive index.",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      subject: "Physics",
      type: "mixed",
      dueDate: addDaysIso(2, 17, 0),
      createdAt: addHoursAgoIso(26),
      distributed: true,
      objectiveQuestions: physicsQuestions,
      writtenPrompt: "Describe a laboratory experiment using a rectangular glass block and optical pins to determine the refractive index of glass. Mention two precautions for accuracy.",
      writtenMaxPoints: 6,
      submissions: [
        {
          id: "sub_amara_1",
          studentId: "stu_amara",
          studentName: "Amara Wanjiku",
          submittedAt: addHoursAgoIso(12),
          objectiveAnswers: [1, 2, 2],
          ...gradeObjectiveSubmission(physicsQuestions, [1, 2, 2]),
          writtenPromptResponse:
            "Place the glass block on white paper and trace its outline PQRS. Insert two pins P1 and P2 along an incident ray at angle i. View through the opposite face and align pins P3 and P4 so all four appear in a straight line. Remove the block, join pinholes, draw the normal, and measure angle r. Repeat for 5 angles i and plot sin(i) against sin(r); the gradient gives n. Precautions: place pins vertically and at least 5 cm apart.",
          writtenScore: 6,
          writtenMaxScore: 6,
          teacherFeedback: "Excellent experimental procedure and clear graphical method using sin(i) vs sin(r).",
          status: "graded",
        },
        {
          id: "sub_david_1",
          studentId: "stu_david",
          studentName: "David Kamau",
          submittedAt: addHoursAgoIso(7),
          objectiveAnswers: [1, 0, 2],
          ...gradeObjectiveSubmission(physicsQuestions, [1, 0, 2]),
          writtenPromptResponse:
            "Trace the glass block on paper, put two pins on one side and look from the other side to place two more pins in a straight line. Measure angle i and angle r using a protractor and divide sin i by sin r. Keep pins upright.",
          writtenScore: null,
          writtenMaxScore: 6,
          teacherFeedback: "",
          status: "pending_review",
        },
        {
          id: "sub_faith_1",
          studentId: "stu_faith",
          studentName: "Faith Nyambura",
          submittedAt: addHoursAgoIso(4),
          objectiveAnswers: [0, 2, 1],
          ...gradeObjectiveSubmission(physicsQuestions, [0, 2, 1]),
          writtenPromptResponse:
            "Use a glass block and pins to trace the ray passing through the block, then measure the angle of incidence and refraction with a protractor.",
          writtenScore: null,
          writtenMaxScore: 6,
          teacherFeedback: "",
          status: "pending_review",
        },
      ],
    },
    {
      id: "asg_chem_moles",
      title: "Stoichiometry & Molarity Quick Check",
      description: "Auto-graded objective drill preparing Form 4 students for volumetric titration practicals.",
      classId: clsChemId,
      className: "Form 4 East · Chemistry",
      subject: "Chemistry",
      type: "objective",
      dueDate: addDaysIso(3, 16, 0),
      createdAt: addHoursAgoIso(48),
      distributed: true,
      objectiveQuestions: [
        {
          id: "q_chem_1",
          prompt: "How many moles of NaOH are present in 25.0 cm³ of a 0.20 M solution?",
          options: ["0.005 mol", "0.050 mol", "0.500 mol", "5.000 mol"],
          correctIndex: 0,
          points: 2,
          explanation: "n = M × V(dm³) = 0.20 × (25.0 / 1000) = 0.005 moles.",
        },
        {
          id: "q_chem_2",
          prompt: "Which indicator is most suitable when titrating a strong acid (HCl) against a weak base (NH₃(aq))?",
          options: ["Phenolphthalein", "Methyl orange", "Universal indicator paper", "Litmus solution"],
          correctIndex: 1,
          points: 2,
          explanation: "The equivalence point lies in the acidic pH range (~5), matching methyl orange (pH 3.1–4.4).",
        },
      ],
      writtenPrompt: "",
      writtenMaxPoints: 0,
      submissions: [
        {
          id: "sub_esther_1",
          studentId: "stu_esther",
          studentName: "Esther Achieng",
          submittedAt: addHoursAgoIso(15),
          objectiveAnswers: [0, 1],
          ...gradeObjectiveSubmission(
            [
              { id: "q_chem_1", prompt: "", options: [], correctIndex: 0, points: 2 },
              { id: "q_chem_2", prompt: "", options: [], correctIndex: 1, points: 2 },
            ],
            [0, 1]
          ),
          writtenPromptResponse: "",
          writtenScore: null,
          writtenMaxScore: 0,
          teacherFeedback: "Auto-graded 100% accuracy.",
          status: "graded",
        },
      ],
    },
  ];

  const sharedResources: SharedResourceItem[] = [
    {
      id: "res_klb_phys_1",
      title: "KLB Secondary Physics Book 1 · Chapter 4: Rectilinear Propagation & Refraction",
      resourceType: "book",
      bookId: "10b",
      subject: "Physics",
      curriculum: "KCSE",
      targetClassId: clsPhysId,
      targetClassName: "Form 3 North · Physics",
      notes: "Read worked examples 4.2–4.5 before Wednesday's ray box practical.",
      sharedAt: addHoursAgoIso(20),
    },
    {
      id: "res_cbc_intsci_1",
      title: "CBC Grade 9 Integrated Science · Mixtures & Separation Workbook",
      resourceType: "exercise",
      bookId: "cbc-g9-intscience",
      subject: "Integrated Science",
      curriculum: "CBC",
      targetClassId: clsIntSciId,
      targetClassName: "Grade 9 Blue · Integrated Science",
      notes: "Complete Strand 2.3 inquiry questions in your STEM studio groups.",
      sharedAt: addHoursAgoIso(40),
    },
  ];

  const communications: CommunicationMessage[] = [
    {
      id: "msg_ann_1",
      channel: "announcement",
      recipientName: "Form 3 North · Physics",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      subject: "Physics",
      title: "Lab B2 Optics Practical Apparatus Checklist",
      body: "Please arrive 5 minutes early with your scientific calculator, ruler, and KLB Physics reference notes for the rectangular glass block refraction lab.",
      sentAt: addHoursAgoIso(14),
    },
    {
      id: "msg_par_1",
      channel: "parent",
      recipientName: "Beatrice Nyambura (Parent of Faith Nyambura)",
      recipientEmail: "b.nyambura@parent.bluestate.ac.ke",
      classId: clsPhysId,
      className: "Form 3 North · Physics",
      subject: "Physics",
      title: "Formula Foundations Clinic Invitation",
      body: "Dear Mrs. Nyambura, Faith has been enrolled in our Tuesday after-class Formula Foundations group to strengthen kinematics graphing and unit conversions.",
      sentAt: addHoursAgoIso(28),
      studentId: "stu_faith",
    },
  ];

  const aiHistory: AiTeachingGeneration[] = [];

  const activityHistory: TeachingActivityEntry[] = [
    {
      id: "act_1",
      action: "Distributed Mixed Assessment",
      module: "assignments",
      detail: "Optics & Kinematics Diagnostic Check assigned to Form 3 North · Physics",
      timestamp: addHoursAgoIso(26),
    },
    {
      id: "act_2",
      action: "Shared Curriculum Textbook",
      module: "resources",
      detail: "KLB Secondary Physics Book 1 recommended to Form 3 North · Physics",
      timestamp: addHoursAgoIso(20),
    },
    {
      id: "act_3",
      action: "Graded Submission",
      module: "assignments",
      detail: "Reviewed Amara Wanjiku's refraction experiment response (12/12 total)",
      timestamp: addHoursAgoIso(11),
    },
  ];

  return {
    teacherId,
    profile,
    classrooms,
    students,
    assignments,
    sharedResources,
    communications,
    aiHistory,
    activityHistory,
    updatedAt: new Date().toISOString(),
  };
}

function recalculateClassroomStats(ws: TeacherPortalWorkspace): void {
  ws.classrooms = ws.classrooms.map((cls) => {
    const classStudents = ws.students.filter((s) => s.classId === cls.id);
    if (classStudents.length === 0) return cls;
    const avgScore = Math.round(
      classStudents.reduce((acc, s) => acc + (Number(s.averageScore) || 0), 0) / classStudents.length
    );
    const avgAttend = Math.round(
      classStudents.reduce((acc, s) => acc + (Number(s.attendanceRate) || 0), 0) / classStudents.length
    );
    return {
      ...cls,
      averageScore: avgScore,
      attendanceRate: avgAttend,
    };
  });
}

function appendActivity(
  ws: TeacherPortalWorkspace,
  action: string,
  module: TeacherPortalModuleId,
  detail: string
): void {
  ws.activityHistory.unshift({
    id: `act_${crypto.randomUUID()}`,
    action,
    module,
    detail,
    timestamp: new Date().toISOString(),
  });
  if (ws.activityHistory.length > 50) {
    ws.activityHistory = ws.activityHistory.slice(0, 50);
  }
  ws.updatedAt = new Date().toISOString();
}

export async function readTeacherWorkspace(params: {
  uploadsDir: string;
  teacherId: string;
  email?: string;
  fullName?: string;
  existingProfile?: any;
  supabase?: SupabaseClient | null;
  s3?: S3Client | null;
  b2BucketName?: string;
}): Promise<TeacherPortalWorkspace> {
  const { uploadsDir, teacherId, email, fullName, existingProfile, supabase, s3, b2BucketName } = params;
  const filePath = getWorkspaceFilePath(uploadsDir, teacherId);
  const safeId = getSafeUserId(teacherId);

  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.classrooms)) {
        return parsed as TeacherPortalWorkspace;
      }
    } catch (_) {}
  }

  // Try Supabase Storage backup
  if (supabase) {
    try {
      const { data } = await supabase.storage
        .from("workspace-files")
        .download(`${teacherId}/teacher-portal.json`);
      if (data) {
        const text = await data.text();
        const parsed = JSON.parse(text);
        if (parsed && Array.isArray(parsed.classrooms)) {
          fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2), "utf-8");
          return parsed as TeacherPortalWorkspace;
        }
      }
    } catch (_) {}
  }

  // Try B2 backup
  if (s3 && b2BucketName) {
    try {
      const obj = await s3.send(
        new GetObjectCommand({
          Bucket: b2BucketName,
          Key: `teacher-portal/${safeId}.json`,
        })
      );
      if (obj.Body) {
        const text = await obj.Body.transformToString("utf-8");
        const parsed = JSON.parse(text);
        if (parsed && Array.isArray(parsed.classrooms)) {
          fs.writeFileSync(filePath, JSON.stringify(parsed, null, 2), "utf-8");
          return parsed as TeacherPortalWorkspace;
        }
      }
    } catch (_) {}
  }

  // First-time workspace creation & persistence
  const seeded = buildInitialTeacherWorkspace(teacherId, email, fullName, existingProfile);
  await saveTeacherWorkspace({
    uploadsDir,
    workspace: seeded,
    supabase,
    s3,
    b2BucketName,
  });
  return seeded;
}

export async function saveTeacherWorkspace(params: {
  uploadsDir: string;
  workspace: TeacherPortalWorkspace;
  supabase?: SupabaseClient | null;
  s3?: S3Client | null;
  b2BucketName?: string;
}): Promise<TeacherPortalWorkspace> {
  const { uploadsDir, workspace, supabase, s3, b2BucketName } = params;
  recalculateClassroomStats(workspace);
  workspace.updatedAt = new Date().toISOString();

  const filePath = getWorkspaceFilePath(uploadsDir, workspace.teacherId);
  const safeId = getSafeUserId(workspace.teacherId);
  const serialized = JSON.stringify(workspace, null, 2);

  try {
    fs.writeFileSync(filePath, serialized, "utf-8");
  } catch (err) {
    console.warn("[TeacherPortal] Local write warning:", err);
  }

  if (supabase) {
    try {
      await supabase.storage
        .from("workspace-files")
        .upload(`${workspace.teacherId}/teacher-portal.json`, Buffer.from(serialized, "utf-8"), {
          contentType: "application/json",
          upsert: true,
        });
    } catch (_) {}
  }

  if (s3 && b2BucketName) {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: b2BucketName,
          Key: `teacher-portal/${safeId}.json`,
          ContentType: "application/json",
          Body: Buffer.from(serialized, "utf-8"),
        })
      );
    } catch (_) {}
  }

  return workspace;
}

export function createClassroomInWorkspace(
  ws: TeacherPortalWorkspace,
  input: {
    name: string;
    subject: string;
    gradeOrForm: string;
    curriculum: "CBC" | "KCSE";
    schedule: string;
    room: string;
  }
): TeacherClassroom {
  const cls: TeacherClassroom = {
    id: `cls_${crypto.randomUUID().slice(0, 8)}`,
    name: String(input.name || "").trim(),
    subject: String(input.subject || "General Studies").trim(),
    gradeOrForm: String(input.gradeOrForm || "Form 1").trim(),
    curriculum: input.curriculum === "CBC" ? "CBC" : "KCSE",
    schedule: String(input.schedule || "Mon · Wed · 09:00").trim(),
    room: String(input.room || "Room 101").trim(),
    averageScore: 0,
    attendanceRate: 100,
    groups: [],
    lessons: [],
  };
  ws.classrooms.unshift(cls);
  appendActivity(ws, "Created Classroom", "classrooms", `${cls.name} (${cls.curriculum})`);
  return cls;
}

export function addLessonToClassroom(
  ws: TeacherPortalWorkspace,
  classId: string,
  input: { topic: string; scheduledFor: string; room?: string; durationMinutes?: number }
): UpcomingLesson | null {
  const cls = ws.classrooms.find((c) => c.id === classId);
  if (!cls) return null;
  const lesson: UpcomingLesson = {
    id: `les_${crypto.randomUUID().slice(0, 8)}`,
    classId: cls.id,
    className: cls.name,
    subject: cls.subject,
    topic: String(input.topic || "").trim(),
    scheduledFor: input.scheduledFor || new Date().toISOString(),
    room: String(input.room || cls.room || "Classroom").trim(),
    durationMinutes: Math.max(20, Math.min(180, Number(input.durationMinutes) || 60)),
    status: "upcoming",
    lessonPlanReady: false,
  };
  cls.lessons.unshift(lesson);
  appendActivity(ws, "Scheduled Lesson", "classrooms", `${lesson.topic} for ${cls.name}`);
  return lesson;
}

export function toggleLessonStatusInWorkspace(
  ws: TeacherPortalWorkspace,
  classId: string,
  lessonId: string,
  status: "upcoming" | "taught"
): UpcomingLesson | null {
  const cls = ws.classrooms.find((c) => c.id === classId);
  if (!cls) return null;
  const lesson = cls.lessons.find((l) => l.id === lessonId);
  if (!lesson) return null;
  lesson.status = status;
  appendActivity(
    ws,
    status === "taught" ? "Completed Lesson" : "Reopened Lesson",
    "dashboard",
    `${lesson.topic} (${cls.name})`
  );
  return lesson;
}

export function createLearningGroupInWorkspace(
  ws: TeacherPortalWorkspace,
  classId: string,
  input: { name: string; focus: LearningGroup["focus"]; description: string; studentIds?: string[] }
): LearningGroup | null {
  const cls = ws.classrooms.find((c) => c.id === classId);
  if (!cls) return null;
  const memberIds = Array.isArray(input.studentIds) ? input.studentIds : [];
  const group: LearningGroup = {
    id: `grp_${crypto.randomUUID().slice(0, 8)}`,
    name: String(input.name || "").trim(),
    focus: input.focus || "Core",
    description: String(input.description || "").trim(),
    studentIds: memberIds,
  };
  cls.groups.push(group);

  // Sync student group pointers
  for (const stu of ws.students) {
    if (stu.classId === cls.id && memberIds.includes(stu.id)) {
      stu.groupId = group.id;
      stu.groupName = group.name;
    }
  }
  appendActivity(ws, "Created Learning Group", "classrooms", `${group.name} (${group.focus}) in ${cls.name}`);
  return group;
}

export function assignStudentGroupInWorkspace(
  ws: TeacherPortalWorkspace,
  studentId: string,
  groupId: string | null
): TeacherStudentRecord | null {
  const student = ws.students.find((s) => s.id === studentId);
  if (!student) return null;
  const cls = ws.classrooms.find((c) => c.id === student.classId);
  if (!cls) return null;

  for (const grp of cls.groups) {
    grp.studentIds = grp.studentIds.filter((id) => id !== student.id);
  }
  if (!groupId) {
    student.groupId = undefined;
    student.groupName = undefined;
    appendActivity(ws, "Unassigned Learning Group", "classrooms", `${student.name} removed from group`);
    return student;
  }

  const targetGroup = cls.groups.find((g) => g.id === groupId);
  if (!targetGroup) return null;
  if (!targetGroup.studentIds.includes(student.id)) {
    targetGroup.studentIds.push(student.id);
  }
  student.groupId = targetGroup.id;
  student.groupName = targetGroup.name;
  appendActivity(ws, "Assigned Learning Group", "classrooms", `${student.name} -> ${targetGroup.name}`);
  return student;
}

export function enrollStudentInWorkspace(
  ws: TeacherPortalWorkspace,
  classId: string,
  input: {
    id?: string;
    name: string;
    email?: string;
    admissionNo?: string;
    groupId?: string;
    parentName?: string;
    parentEmail?: string;
    parentPhone?: string;
  }
): TeacherStudentRecord | null {
  const cls = ws.classrooms.find((c) => c.id === classId);
  if (!cls) return null;
  const cleanName = String(input.name || "").trim();
  if (!cleanName) return null;

  const group = input.groupId ? cls.groups.find((g) => g.id === input.groupId) : undefined;
  const studentId = input.id ? String(input.id) : `stu_${crypto.randomUUID().slice(0, 8)}`;

  const existing = ws.students.find(
    (s) => s.classId === cls.id && (s.id === studentId || (input.email && s.email.toLowerCase() === input.email.toLowerCase()))
  );
  if (existing) return existing;

  const record: TeacherStudentRecord = {
    id: studentId,
    name: cleanName,
    email: String(input.email || `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@bluestate.ac.ke`).trim(),
    admissionNo: String(input.admissionNo || `BS-${Math.floor(3100 + Math.random() * 5900)}`).trim(),
    classId: cls.id,
    className: cls.name,
    groupId: group?.id,
    groupName: group?.name,
    overallProgress: 65,
    averageScore: 70,
    attendanceRate: 95,
    readingHoursWeek: 3.5,
    trendHistory: [
      { label: "Wk 1", score: 66 },
      { label: "Wk 2", score: 68 },
      { label: "Wk 3", score: 69 },
      { label: "Wk 4", score: 70 },
    ],
    topicMastery: [
      { topic: `${cls.subject} Core Concepts`, mastery: 72 },
      { topic: `${cls.subject} Applications`, mastery: 68 },
    ],
    strengths: ["Class participation"],
    weaknesses: ["Timed structured practice"],
    needsSupport: false,
    parentName: String(input.parentName || `Guardian of ${cleanName}`).trim(),
    parentEmail: String(input.parentEmail || "").trim(),
    parentPhone: String(input.parentPhone || "").trim(),
    lastActiveAt: new Date().toISOString(),
  };

  ws.students.push(record);
  if (group && !group.studentIds.includes(record.id)) {
    group.studentIds.push(record.id);
  }
  appendActivity(ws, "Enrolled Student", "classrooms", `${record.name} added to ${cls.name}`);
  return record;
}

export function createAssignmentInWorkspace(
  ws: TeacherPortalWorkspace,
  input: {
    title: string;
    description: string;
    classId: string;
    type: "objective" | "written" | "mixed";
    dueDate: string;
    distributed?: boolean;
    objectiveQuestions?: Array<{
      prompt: string;
      options: string[];
      correctIndex: number;
      points?: number;
      explanation?: string;
    }>;
    writtenPrompt?: string;
    writtenMaxPoints?: number;
  }
): TeacherAssignment | null {
  const cls = ws.classrooms.find((c) => c.id === input.classId);
  if (!cls) return null;

  const objectiveQuestions: ObjectiveQuestion[] = Array.isArray(input.objectiveQuestions)
    ? input.objectiveQuestions
        .filter((q) => String(q?.prompt || "").trim())
        .map((q) => ({
          id: `q_${crypto.randomUUID().slice(0, 8)}`,
          prompt: String(q.prompt).trim(),
          options: Array.isArray(q.options) ? q.options.map((o) => String(o || "").trim()).filter(Boolean) : [],
          correctIndex: Math.max(0, Number(q.correctIndex) || 0),
          points: Math.max(1, Number(q.points) || 2),
          explanation: q.explanation ? String(q.explanation).trim() : undefined,
        }))
    : [];

  const assignment: TeacherAssignment = {
    id: `asg_${crypto.randomUUID().slice(0, 8)}`,
    title: String(input.title || "").trim(),
    description: String(input.description || "").trim(),
    classId: cls.id,
    className: cls.name,
    subject: cls.subject,
    type: input.type || (objectiveQuestions.length > 0 && input.writtenPrompt ? "mixed" : objectiveQuestions.length > 0 ? "objective" : "written"),
    dueDate: input.dueDate || addDaysIso(5, 17, 0),
    createdAt: new Date().toISOString(),
    distributed: input.distributed !== false,
    objectiveQuestions,
    writtenPrompt: String(input.writtenPrompt || "").trim(),
    writtenMaxPoints: Math.max(0, Number(input.writtenMaxPoints) || (input.writtenPrompt ? 10 : 0)),
    submissions: [],
  };

  ws.assignments.unshift(assignment);
  appendActivity(
    ws,
    assignment.distributed ? "Distributed Assessment" : "Drafted Assessment",
    "assignments",
    `${assignment.title} -> ${cls.name}`
  );
  return assignment;
}

export function recordSubmissionInWorkspace(
  ws: TeacherPortalWorkspace,
  assignmentId: string,
  input: {
    studentId: string;
    objectiveAnswers?: number[];
    writtenPromptResponse?: string;
  }
): AssignmentSubmission | null {
  const asg = ws.assignments.find((a) => a.id === assignmentId);
  if (!asg) return null;
  const student = ws.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const answers = Array.isArray(input.objectiveAnswers) ? input.objectiveAnswers : [];
  const { objectiveScore, objectiveMaxScore, objectiveBreakdown } = gradeObjectiveSubmission(
    asg.objectiveQuestions,
    answers
  );
  const writtenText = String(input.writtenPromptResponse || "").trim();
  const hasWritten = Boolean(asg.writtenPrompt && asg.writtenMaxPoints > 0);

  const status: AssignmentSubmission["status"] = hasWritten
    ? "pending_review"
    : asg.objectiveQuestions.length > 0
    ? "graded"
    : "pending_review";

  const submission: AssignmentSubmission = {
    id: `sub_${crypto.randomUUID().slice(0, 8)}`,
    studentId: student.id,
    studentName: student.name,
    submittedAt: new Date().toISOString(),
    objectiveAnswers: answers,
    objectiveScore,
    objectiveMaxScore,
    objectiveBreakdown,
    writtenPromptResponse: writtenText,
    writtenScore: null,
    writtenMaxScore: asg.writtenMaxPoints,
    teacherFeedback:
      !hasWritten && asg.objectiveQuestions.length > 0
        ? `Automatically graded: ${objectiveScore}/${objectiveMaxScore} objective marks.`
        : "",
    status,
  };

  const existingIdx = asg.submissions.findIndex((s) => s.studentId === student.id);
  if (existingIdx >= 0) {
    asg.submissions[existingIdx] = submission;
  } else {
    asg.submissions.unshift(submission);
  }

  appendActivity(
    ws,
    "Recorded & Auto-Graded Submission",
    "assignments",
    `${student.name} submitted ${asg.title} (${objectiveScore}/${objectiveMaxScore} objective)`
  );
  return submission;
}

export function gradeWrittenSubmissionInWorkspace(
  ws: TeacherPortalWorkspace,
  assignmentId: string,
  submissionId: string,
  input: { writtenScore: number; teacherFeedback: string }
): AssignmentSubmission | null {
  const asg = ws.assignments.find((a) => a.id === assignmentId);
  if (!asg) return null;
  const sub = asg.submissions.find((s) => s.id === submissionId);
  if (!sub) return null;

  // Re-run objective grading to guarantee integrity
  const objRes = gradeObjectiveSubmission(asg.objectiveQuestions, sub.objectiveAnswers || []);
  sub.objectiveScore = objRes.objectiveScore;
  sub.objectiveMaxScore = objRes.objectiveMaxScore;
  sub.objectiveBreakdown = objRes.objectiveBreakdown;

  const maxWritten = Math.max(0, sub.writtenMaxScore || asg.writtenMaxPoints || 0);
  const clampedWritten = Math.max(0, Math.min(maxWritten, Number(input.writtenScore) || 0));
  sub.writtenScore = clampedWritten;
  sub.teacherFeedback = String(input.teacherFeedback || "").trim();
  sub.status = "graded";

  // Reflect updated mastery on student's average score & trend
  const student = ws.students.find((s) => s.id === sub.studentId);
  if (student) {
    const totalEarned = sub.objectiveScore + clampedWritten;
    const totalPossible = sub.objectiveMaxScore + maxWritten;
    if (totalPossible > 0) {
      const pct = Math.round((totalEarned / totalPossible) * 100);
      student.averageScore = Math.round((student.averageScore * 0.7) + (pct * 0.3));
      student.overallProgress = Math.min(100, Math.max(student.overallProgress, Math.round((student.overallProgress + pct) / 2)));
      student.needsSupport = student.averageScore < 65;
    }
  }

  appendActivity(
    ws,
    "Reviewed Written Response",
    "assignments",
    `${sub.studentName} graded on ${asg.title} (${clampedWritten}/${maxWritten} written)`
  );
  return sub;
}

export function shareResourceInWorkspace(
  ws: TeacherPortalWorkspace,
  input: {
    title: string;
    resourceType: SharedResourceItem["resourceType"];
    bookId?: string;
    subject: string;
    curriculum: "CBC" | "KCSE";
    targetClassId: string;
    targetGroupId?: string;
    notes: string;
  }
): SharedResourceItem | null {
  const cls = ws.classrooms.find((c) => c.id === input.targetClassId);
  if (!cls) return null;
  const grp = input.targetGroupId ? cls.groups.find((g) => g.id === input.targetGroupId) : undefined;
  const item: SharedResourceItem = {
    id: `res_${crypto.randomUUID().slice(0, 8)}`,
    title: String(input.title || "").trim(),
    resourceType: input.resourceType || "book",
    bookId: input.bookId ? String(input.bookId).trim() : undefined,
    subject: String(input.subject || cls.subject).trim(),
    curriculum: input.curriculum === "CBC" ? "CBC" : "KCSE",
    targetClassId: cls.id,
    targetClassName: cls.name,
    targetGroupId: grp?.id,
    targetGroupName: grp?.name,
    notes: String(input.notes || "").trim(),
    sharedAt: new Date().toISOString(),
  };
  ws.sharedResources.unshift(item);
  appendActivity(
    ws,
    "Shared Learning Resource",
    "resources",
    `${item.title} -> ${cls.name}${grp ? ` (${grp.name})` : ""}`
  );
  return item;
}

export function recordCommunicationInWorkspace(
  ws: TeacherPortalWorkspace,
  input: {
    channel: CommunicationMessage["channel"];
    classId?: string;
    studentId?: string;
    recipientName?: string;
    recipientEmail?: string;
    title: string;
    body: string;
  }
): CommunicationMessage {
  const cls = input.classId ? ws.classrooms.find((c) => c.id === input.classId) : undefined;
  const student = input.studentId ? ws.students.find((s) => s.id === input.studentId) : undefined;

  let resolvedRecipient = String(input.recipientName || "").trim();
  let resolvedEmail = String(input.recipientEmail || "").trim();
  if (!resolvedRecipient) {
    if (input.channel === "announcement" && cls) {
      resolvedRecipient = cls.name;
    } else if (input.channel === "parent" || input.channel === "progress_report") {
      resolvedRecipient = student ? `${student.parentName} (Parent of ${student.name})` : "Parent / Guardian";
      resolvedEmail = resolvedEmail || student?.parentEmail || "";
    } else if (student) {
      resolvedRecipient = student.name;
      resolvedEmail = resolvedEmail || student.email;
    } else {
      resolvedRecipient = "Class Cohort";
    }
  }

  const msg: CommunicationMessage = {
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    channel: input.channel || "announcement",
    recipientName: resolvedRecipient,
    recipientEmail: resolvedEmail || undefined,
    classId: cls?.id || student?.classId,
    className: cls?.name || student?.className,
    subject: cls?.subject,
    title: String(input.title || "").trim(),
    body: String(input.body || "").trim(),
    sentAt: new Date().toISOString(),
    studentId: student?.id,
    reportMetrics:
      input.channel === "progress_report" && student
        ? {
            averageScore: student.averageScore,
            progress: student.overallProgress,
            attendanceRate: student.attendanceRate,
            strengths: student.strengths,
            weaknesses: student.weaknesses,
          }
        : undefined,
  };

  ws.communications.unshift(msg);
  appendActivity(
    ws,
    msg.channel === "progress_report"
      ? "Sent Academic Progress Report"
      : msg.channel === "announcement"
      ? "Posted Class Announcement"
      : msg.channel === "parent"
      ? "Messaged Parent"
      : "Messaged Student",
    "communication",
    `${msg.title} -> ${msg.recipientName}`
  );
  return msg;
}

export function updateTeacherProfileInWorkspace(
  ws: TeacherPortalWorkspace,
  patch: Partial<TeacherProfileData>
): TeacherProfileData {
  ws.profile = {
    ...ws.profile,
    ...patch,
    assignedSubjects: Array.isArray(patch.assignedSubjects)
      ? patch.assignedSubjects.map((s) => String(s).trim()).filter(Boolean)
      : ws.profile.assignedSubjects,
    settings: {
      ...ws.profile.settings,
      ...(patch.settings || {}),
    },
  };
  appendActivity(ws, "Updated Teacher Profile", "profile", "Updated professional details & settings");
  return ws.profile;
}

export function recordAiGenerationInWorkspace(
  ws: TeacherPortalWorkspace,
  entry: AiTeachingGeneration
): void {
  ws.aiHistory.unshift(entry);
  if (ws.aiHistory.length > 25) {
    ws.aiHistory = ws.aiHistory.slice(0, 25);
  }
  appendActivity(
    ws,
    "Used AI Teaching Assistant",
    "ai-assistant",
    `${entry.mode.replace("_", " ")} · ${entry.subject}: ${entry.topic}`
  );
}
