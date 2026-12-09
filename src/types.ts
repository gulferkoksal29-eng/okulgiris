export type PreferredRole = 'teacher' | 'student';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type LessonStatus = 'active' | 'completed';
export type EokulRecordType = 'yoklama' | 'kazanim_defter' | 'etkinlik' | 'degerlendirme';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  JOIN_CODE_PATTERN: /^[A-Z0-9_-]+$/,
  MAX_ID_LEN: 128,
  MAX_NAME_LEN: 120,
  MAX_SCHOOL_NO_LEN: 20,
  MAX_TITLE_LEN: 180,
  MAX_UNIT_LEN: 150,
  MAX_SUMMARY_LEN: 600,
  MAX_LOG_SUMMARY_LEN: 300,
  MAX_OUTCOMES: 10,
  MAX_TASKS: 12,
  MAX_SCENES: 10,
  MAX_QUIZ: 12,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  preferredRole: PreferredRole;
  schoolNumber?: string;
}

export interface Classroom {
  id: string;
  teacherUid: string;
  teacherName: string;
  schoolName: string;
  className: string;
  gradeLevel: string;
  subject: string;
  joinCode: string;
  autoSyncEokul: boolean;
}

export interface RosterStudent {
  studentId: string;
  classId: string;
  teacherUid: string;
  schoolNumber: string;
  fullName: string;
  attendanceStatus: AttendanceStatus;
  lastQuizScore: number;
  lastWorksheetDone: boolean;
  eokulSyncStatus: 'synced' | 'pending';
}

export interface Enrollment {
  id: string;
  classId: string;
  joinCode: string;
  studentUid: string;
  studentName: string;
  schoolNumber: string;
  className: string;
  subject: string;
  teacherUid: string;
}

export interface LessonOutcome {
  code: string;
  title: string;
  description: string;
  entryPrompt: string;
}

export interface WorksheetTask {
  id: string;
  taskType: string;
  question: string;
  hint: string;
  sampleAnswer: string;
}

export interface VideoScene {
  sceneTitle: string;
  visualType: string;
  narrationText: string;
  keyTakeaway: string;
  labels: string[];
  formula: string;
}

export interface VideoSource {
  title: string;
  uri: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  outcomeCode: string;
}

export interface LessonSession {
  id: string;
  classId: string;
  teacherUid: string;
  title: string;
  unitName: string;
  gradeLevel: string;
  subject: string;
  lessonDate: string;
  lessonHour: number;
  status: LessonStatus;
  eokulSynced: boolean;
  eokulSyncLabel: string;
  outcomes: LessonOutcome[];
  worksheetTitle: string;
  worksheetTasks: WorksheetTask[];
  videoTitle: string;
  videoSummary: string;
  youtubeVideoId: string;
  videoScenes: VideoScene[];
  videoSources: VideoSource[];
  quizTitle: string;
  quizQuestions: QuizQuestion[];
  attendancePresentCount: number;
  attendanceAbsentCount: number;
  attendanceLateCount: number;
}

export interface StudentSubmission {
  id: string;
  classId: string;
  lessonId: string;
  studentUid: string;
  studentName: string;
  schoolNumber: string;
  teacherUid: string;
  worksheetAnswers: string[];
  worksheetCompleted: boolean;
  quizAnswers: number[];
  quizScore: number;
  quizTotal: number;
  quizCompleted: boolean;
  eokulGradeSynced: boolean;
}

export interface EokulLog {
  id: string;
  classId: string;
  lessonId: string;
  teacherUid: string;
  recordType: EokulRecordType;
  summary: string;
  affectedCount: number;
  status: 'synced' | 'pending';
  eokulRefCode: string;
  syncedAtText?: string;
}
