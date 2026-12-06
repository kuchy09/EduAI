import { authenticatedApiFetch } from './socialChatClient';
import type {
  AiTeachingGeneration,
  AiTeachingMode,
  AssignmentSubmission,
  CommunicationMessage,
  DirectoryStudentCandidate,
  LearningGroup,
  ObjectiveQuestion,
  SharedResourceItem,
  TeacherAssignment,
  TeacherClassroom,
  TeacherPortalWorkspace,
  TeacherProfileData,
  TeacherStudentRecord,
  UpcomingLesson,
} from '../../shared/teacherPortalTypes';

export async function fetchTeacherWorkspace(): Promise<{
  workspace: TeacherPortalWorkspace;
  directoryStudents: DirectoryStudentCandidate[];
}> {
  return authenticatedApiFetch('/api/teacher/workspace', { method: 'GET' });
}

export async function createTeacherClassroom(input: {
  name: string;
  subject: string;
  gradeOrForm: string;
  curriculum: 'CBC' | 'KCSE';
  schedule: string;
  room: string;
}): Promise<{ classroom: TeacherClassroom; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch('/api/teacher/classrooms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function scheduleTeacherLesson(
  classId: string,
  input: { topic: string; scheduledFor: string; room?: string; durationMinutes?: number }
): Promise<{ lesson: UpcomingLesson; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(`/api/teacher/classrooms/${encodeURIComponent(classId)}/lessons`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateLessonStatus(
  classId: string,
  lessonId: string,
  status: 'upcoming' | 'taught'
): Promise<{ lesson: UpcomingLesson; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(
    `/api/teacher/classrooms/${encodeURIComponent(classId)}/lessons/${encodeURIComponent(lessonId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export async function createLearningGroup(
  classId: string,
  input: {
    name: string;
    focus: LearningGroup['focus'];
    description: string;
    studentIds?: string[];
  }
): Promise<{ group: LearningGroup; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(`/api/teacher/classrooms/${encodeURIComponent(classId)}/groups`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function enrollClassStudent(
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
): Promise<{ student: TeacherStudentRecord; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(`/api/teacher/classrooms/${encodeURIComponent(classId)}/students`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function assignStudentToGroup(
  studentId: string,
  groupId: string | null
): Promise<{ student: TeacherStudentRecord; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(`/api/teacher/students/${encodeURIComponent(studentId)}/group`, {
    method: 'PATCH',
    body: JSON.stringify({ groupId }),
  });
}

export async function createTeacherAssignment(input: {
  title: string;
  description: string;
  classId: string;
  type: 'objective' | 'written' | 'mixed';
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
}): Promise<{ assignment: TeacherAssignment; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch('/api/teacher/assignments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function submitStudentAssignmentResponse(
  assignmentId: string,
  input: {
    studentId: string;
    objectiveAnswers?: number[];
    writtenPromptResponse?: string;
  }
): Promise<{ submission: AssignmentSubmission; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(`/api/teacher/assignments/${encodeURIComponent(assignmentId)}/submissions`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function gradeWrittenSubmission(
  assignmentId: string,
  submissionId: string,
  input: { writtenScore: number; teacherFeedback: string }
): Promise<{ submission: AssignmentSubmission; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch(
    `/api/teacher/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/grade`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    }
  );
}

export async function shareTeacherResource(input: {
  title: string;
  resourceType: SharedResourceItem['resourceType'];
  bookId?: string;
  subject: string;
  curriculum: 'CBC' | 'KCSE';
  targetClassId: string;
  targetGroupId?: string;
  notes: string;
}): Promise<{ resource: SharedResourceItem; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch('/api/teacher/resources/share', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function sendTeacherCommunication(input: {
  channel: CommunicationMessage['channel'];
  classId?: string;
  studentId?: string;
  recipientName?: string;
  recipientEmail?: string;
  title: string;
  body: string;
}): Promise<{ communication: CommunicationMessage; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch('/api/teacher/communication', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateTeacherProfileSettings(
  patch: Partial<TeacherProfileData>
): Promise<{ profile: TeacherProfileData; workspace: TeacherPortalWorkspace }> {
  return authenticatedApiFetch('/api/teacher/profile', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function generateTeacherAiContent(input: {
  mode: AiTeachingMode;
  classId?: string;
  subject?: string;
  curriculum?: string;
  gradeOrForm?: string;
  topic: string;
  extraInstructions?: string;
  questionCount?: number;
}): Promise<{
  generation: AiTeachingGeneration;
  writtenPrompt?: string;
  writtenMaxPoints?: number;
  workspace: TeacherPortalWorkspace;
}> {
  return authenticatedApiFetch('/api/teacher/ai-assist', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
