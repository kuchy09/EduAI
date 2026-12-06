export type TeacherPortalModuleId =
  | 'dashboard'
  | 'classrooms'
  | 'ai-assistant'
  | 'assignments'
  | 'intelligence'
  | 'resources'
  | 'communication'
  | 'profile';

export type AiTeachingMode =
  | 'lesson_plan'
  | 'explain_concept'
  | 'teaching_examples'
  | 'revision_material'
  | 'quiz_exam';

export interface TeacherProfileSettings {
  emailNotifications: boolean;
  autoGradeObjective: boolean;
  parentDigestWeekly: boolean;
  aiGroundingStrict: boolean;
}

export interface TeacherProfileData {
  fullName: string;
  email: string;
  title: string;
  qualification: string;
  tscNumber: string;
  assignedSchool: string;
  department: string;
  assignedSubjects: string[];
  curriculumFocus: 'CBC' | 'KCSE' | 'CBC & KCSE';
  bio: string;
  settings: TeacherProfileSettings;
}

export interface LearningGroup {
  id: string;
  name: string;
  focus: 'Foundation' | 'Core' | 'Accelerated' | 'Lab';
  description: string;
  studentIds: string[];
}

export interface UpcomingLesson {
  id: string;
  classId: string;
  className: string;
  subject: string;
  topic: string;
  scheduledFor: string;
  room: string;
  durationMinutes: number;
  status: 'upcoming' | 'taught';
  lessonPlanReady?: boolean;
}

export interface TeacherClassroom {
  id: string;
  name: string;
  subject: string;
  gradeOrForm: string;
  curriculum: 'CBC' | 'KCSE';
  schedule: string;
  room: string;
  averageScore: number;
  attendanceRate: number;
  groups: LearningGroup[];
  lessons: UpcomingLesson[];
}

export interface SubjectTopicScore {
  topic: string;
  mastery: number;
}

export interface TeacherStudentRecord {
  id: string;
  name: string;
  email: string;
  admissionNo: string;
  classId: string;
  className: string;
  groupId?: string;
  groupName?: string;
  overallProgress: number;
  averageScore: number;
  attendanceRate: number;
  readingHoursWeek: number;
  trendHistory: Array<{ label: string; score: number }>;
  topicMastery: SubjectTopicScore[];
  strengths: string[];
  weaknesses: string[];
  needsSupport: boolean;
  supportReason?: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  lastActiveAt: string;
}

export interface ObjectiveQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
  explanation?: string;
}

export interface ObjectiveBreakdownItem {
  questionId: string;
  correct: boolean;
  selectedIndex: number;
  correctIndex: number;
  pointsAwarded: number;
}

export interface AssignmentSubmission {
  id: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  objectiveAnswers: number[];
  objectiveScore: number;
  objectiveMaxScore: number;
  objectiveBreakdown: ObjectiveBreakdownItem[];
  writtenPromptResponse: string;
  writtenScore: number | null;
  writtenMaxScore: number;
  teacherFeedback: string;
  status: 'pending_review' | 'auto_graded' | 'graded' | 'missing';
}

export interface TeacherAssignment {
  id: string;
  title: string;
  description: string;
  classId: string;
  className: string;
  subject: string;
  type: 'objective' | 'written' | 'mixed';
  dueDate: string;
  createdAt: string;
  distributed: boolean;
  objectiveQuestions: ObjectiveQuestion[];
  writtenPrompt: string;
  writtenMaxPoints: number;
  submissions: AssignmentSubmission[];
}

export interface SharedResourceItem {
  id: string;
  title: string;
  resourceType: 'book' | 'exercise' | 'lesson_note' | 'revision_pack';
  bookId?: string;
  subject: string;
  curriculum: 'CBC' | 'KCSE';
  targetClassId: string;
  targetClassName: string;
  targetGroupId?: string;
  targetGroupName?: string;
  notes: string;
  sharedAt: string;
}

export interface CommunicationMessage {
  id: string;
  channel: 'announcement' | 'student' | 'parent' | 'progress_report';
  recipientName: string;
  recipientEmail?: string;
  classId?: string;
  className?: string;
  subject?: string;
  title: string;
  body: string;
  sentAt: string;
  studentId?: string;
  reportMetrics?: {
    averageScore: number;
    progress: number;
    attendanceRate: number;
    strengths: string[];
    weaknesses: string[];
  };
}

export interface TeachingActivityEntry {
  id: string;
  action: string;
  module: TeacherPortalModuleId;
  detail: string;
  timestamp: string;
}

export interface AiTeachingGeneration {
  id: string;
  mode: AiTeachingMode;
  classId?: string;
  className?: string;
  subject: string;
  curriculum: string;
  topic: string;
  prompt: string;
  content: string;
  quizQuestions?: ObjectiveQuestion[];
  sources?: Array<{ title: string; snippet?: string }>;
  createdAt: string;
}

export interface DirectoryStudentCandidate {
  id: string;
  name: string;
  email: string;
  subjects: string[];
  institution?: string;
}

export interface TeacherPortalWorkspace {
  teacherId: string;
  profile: TeacherProfileData;
  classrooms: TeacherClassroom[];
  students: TeacherStudentRecord[];
  assignments: TeacherAssignment[];
  sharedResources: SharedResourceItem[];
  communications: CommunicationMessage[];
  aiHistory: AiTeachingGeneration[];
  activityHistory: TeachingActivityEntry[];
  updatedAt: string;
}
