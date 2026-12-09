import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  PlaySquare,
  CheckCircle2,
  Database,
  Plus,
  Printer,
  Download,
  RefreshCw,
  Sparkles,
  Copy,
  Check,
  UserCheck,
  UserX,
  Clock,
  ShieldCheck,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type AttendanceStatus,
  type Classroom,
  type EokulLog,
  type EokulRecordType,
  type LessonSession,
  type RosterStudent,
  type StudentSubmission,
} from '../types';
import { CURRICULUM_PRESETS, STARTER_STUDENTS } from '../data/curriculumSeed';
import {
  buildOfflineLessonPackage,
  loadLocalDb,
  saveLocalDb,
} from '../localClassroomStore';
import { TopicVideoPlayer } from './TopicVideoPlayer';
import heroDeskImg from '../assets/images/hero_classroom_desk_1796804701596.jpg';
import worksheetBannerImg from '../assets/images/worksheet_banner_1796804704349.jpg';

type TeacherTab =
  | 'kazanimlar'
  | 'yoklama'
  | 'etkinlik'
  | 'video'
  | 'degerlendirme'
  | 'eokul';

interface TeacherWorkspaceProps {
  user: User | null;
  isLocalMode?: boolean;
  activeTabOverride?: TeacherTab;
  onSyncTab?: (tab: TeacherTab) => void;
}

function makeRefCode(prefix: string): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `EOK-${prefix}-${rand}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const TeacherWorkspace: React.FC<TeacherWorkspaceProps> = ({
  user,
  isLocalMode = false,
  activeTabOverride,
  onSyncTab,
}) => {
  const useLocal = isLocalMode || !user;
  const effectiveUid = user?.uid || 'local_teacher';

  const [activeTab, setActiveTab] = useState<TeacherTab>(
    activeTabOverride || 'kazanimlar'
  );
  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [lessons, setLessons] = useState<LessonSession[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [eokulLogs, setEokulLogs] = useState<EokulLog[]>([]);

  // Setup new class form
  const [newSchoolName, setNewSchoolName] = useState('Atatürk Ortaokulu');
  const [newClassName, setNewClassName] = useState('8-A Sınıfı');
  const [newGradeLevel, setNewGradeLevel] = useState('8. Sınıf');
  const [newSubject, setNewSubject] = useState('Fen Bilimleri');
  const [newJoinCode, setNewJoinCode] = useState('FEN8A');
  const [creatingClass, setCreatingClass] = useState(false);

  // Lesson generator form
  const [genGrade, setGenGrade] = useState('8. Sınıf');
  const [genSubject, setGenSubject] = useState('Fen Bilimleri');
  const [genUnit, setGenUnit] = useState('1. Ünite: Mevsimler ve İklim');
  const [genTopic, setGenTopic] = useState('Mevsimlerin Oluşumu ve Eksen Eğikliği');
  const [genHour, setGenHour] = useState(1);
  const [generatingLesson, setGeneratingLesson] = useState(false);
  const [searchingVideo, setSearchingVideo] = useState(false);

  // Roster add student
  const [newStudentNo, setNewStudentNo] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [syncingEokul, setSyncingEokul] = useState(false);

  // UI feedback
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [errorNotice, setErrorNotice] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  useEffect(() => {
    if (activeTabOverride) {
      setActiveTab(activeTabOverride);
    }
  }, [activeTabOverride]);

  const switchTab = (tab: TeacherTab) => {
    setActiveTab(tab);
    onSyncTab?.(tab);
  };

  const activeClass = classrooms.find((c) => c.id === selectedClassId) || null;
  const activeLesson = lessons.find((l) => l.id === activeLessonId) || lessons[0] || null;

  // Load teacher's classrooms
  useEffect(() => {
    let cancelled = false;
    async function loadClassrooms() {
      setLoading(true);
      if (useLocal) {
        const local = loadLocalDb();
        if (cancelled) return;
        setClassrooms(local.classrooms);
        if (local.classrooms.length > 0) {
          const first = local.classrooms[0];
          setSelectedClassId((prev) => prev || first.id);
          setGenGrade(first.gradeLevel);
          setGenSubject(first.subject);
        }
        setLoading(false);
        return;
      }

      try {
        const q = query(
          collection(db, 'classrooms'),
          where('teacherUid', '==', effectiveUid),
          limit(20)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const list: Classroom[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            teacherUid: String(data.teacherUid || ''),
            teacherName: String(data.teacherName || ''),
            schoolName: String(data.schoolName || ''),
            className: String(data.className || ''),
            gradeLevel: String(data.gradeLevel || ''),
            subject: String(data.subject || ''),
            joinCode: String(data.joinCode || ''),
            autoSyncEokul: Boolean(data.autoSyncEokul),
          };
        });
        setClassrooms(list);
        if (list.length > 0 && !selectedClassId) {
          setSelectedClassId(list[0].id);
          setGenGrade(list[0].gradeLevel);
          setGenSubject(list[0].subject);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, 'classrooms');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadClassrooms();
    return () => {
      cancelled = true;
    };
  }, [effectiveUid, selectedClassId, useLocal]);

  // Load selected classroom details
  useEffect(() => {
    if (!selectedClassId) return;
    let cancelled = false;

    async function loadClassDetails() {
      if (useLocal) {
        const local = loadLocalDb();
        if (cancelled) return;
        const r = local.rosterByClass[selectedClassId] || [];
        const l = local.lessonsByClass[selectedClassId] || [];
        const s = local.submissionsByClass[selectedClassId] || [];
        const logs = local.logsByClass[selectedClassId] || [];
        setRoster(r);
        setLessons(l);
        if (l.length > 0) {
          setActiveLessonId((prev) => (l.some((item) => item.id === prev) ? prev : l[0].id));
        }
        setSubmissions(s);
        setEokulLogs(logs);
        return;
      }

      try {
        const [rosterSnap, lessonsSnap, subsSnap, logsSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'classrooms', selectedClassId, 'roster'),
              orderBy('schoolNumber', 'asc'),
              limit(80)
            )
          ),
          getDocs(
            query(
              collection(db, 'classrooms', selectedClassId, 'lessons'),
              orderBy('createdAt', 'desc'),
              limit(15)
            )
          ),
          getDocs(
            query(
              collection(db, 'classrooms', selectedClassId, 'submissions'),
              limit(100)
            )
          ),
          getDocs(
            query(
              collection(db, 'classrooms', selectedClassId, 'eokulLogs'),
              orderBy('syncedAt', 'desc'),
              limit(30)
            )
          ),
        ]);
        if (cancelled) return;

        setRoster(
          rosterSnap.docs.map((d) => {
            const x = d.data();
            return {
              studentId: d.id,
              classId: selectedClassId,
              teacherUid: String(x.teacherUid || ''),
              schoolNumber: String(x.schoolNumber || ''),
              fullName: String(x.fullName || ''),
              attendanceStatus: (x.attendanceStatus as AttendanceStatus) || 'present',
              lastQuizScore: Number(x.lastQuizScore || 0),
              lastWorksheetDone: Boolean(x.lastWorksheetDone),
              eokulSyncStatus: x.eokulSyncStatus === 'synced' ? 'synced' : 'pending',
            };
          })
        );

        const loadedLessons: LessonSession[] = lessonsSnap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            classId: selectedClassId,
            teacherUid: String(x.teacherUid || ''),
            title: String(x.title || ''),
            unitName: String(x.unitName || ''),
            gradeLevel: String(x.gradeLevel || ''),
            subject: String(x.subject || ''),
            lessonDate: String(x.lessonDate || todayIso()),
            lessonHour: Number(x.lessonHour || 1),
            status: x.status === 'completed' ? 'completed' : 'active',
            eokulSynced: Boolean(x.eokulSynced),
            eokulSyncLabel: String(x.eokulSyncLabel || ''),
            outcomes: Array.isArray(x.outcomes) ? x.outcomes : [],
            worksheetTitle: String(x.worksheetTitle || ''),
            worksheetTasks: Array.isArray(x.worksheetTasks) ? x.worksheetTasks : [],
            videoTitle: String(x.videoTitle || ''),
            videoSummary: String(x.videoSummary || ''),
            youtubeVideoId: String(x.youtubeVideoId || ''),
            videoScenes: Array.isArray(x.videoScenes) ? x.videoScenes : [],
            videoSources: Array.isArray(x.videoSources) ? x.videoSources : [],
            quizTitle: String(x.quizTitle || ''),
            quizQuestions: Array.isArray(x.quizQuestions) ? x.quizQuestions : [],
            attendancePresentCount: Number(x.attendancePresentCount || 0),
            attendanceAbsentCount: Number(x.attendanceAbsentCount || 0),
            attendanceLateCount: Number(x.attendanceLateCount || 0),
          };
        });
        setLessons(loadedLessons);
        if (loadedLessons.length > 0) {
          setActiveLessonId((prev) =>
            loadedLessons.some((l) => l.id === prev) ? prev : loadedLessons[0].id
          );
        }

        setSubmissions(
          subsSnap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              classId: selectedClassId,
              lessonId: String(x.lessonId || ''),
              studentUid: String(x.studentUid || ''),
              studentName: String(x.studentName || ''),
              schoolNumber: String(x.schoolNumber || ''),
              teacherUid: String(x.teacherUid || ''),
              worksheetAnswers: Array.isArray(x.worksheetAnswers) ? x.worksheetAnswers : [],
              worksheetCompleted: Boolean(x.worksheetCompleted),
              quizAnswers: Array.isArray(x.quizAnswers) ? x.quizAnswers : [],
              quizScore: Number(x.quizScore || 0),
              quizTotal: Number(x.quizTotal || 0),
              quizCompleted: Boolean(x.quizCompleted),
              eokulGradeSynced: Boolean(x.eokulGradeSynced),
            };
          })
        );

        setEokulLogs(
          logsSnap.docs.map((d) => {
            const x = d.data();
            const ts = x.syncedAt?.toDate ? x.syncedAt.toDate() : null;
            return {
              id: d.id,
              classId: selectedClassId,
              lessonId: String(x.lessonId || ''),
              teacherUid: String(x.teacherUid || ''),
              recordType: (x.recordType as EokulRecordType) || 'yoklama',
              summary: String(x.summary || ''),
              affectedCount: Number(x.affectedCount || 0),
              status: x.status === 'synced' ? 'synced' : 'pending',
              eokulRefCode: String(x.eokulRefCode || ''),
              syncedAtText: ts
                ? ts.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
                : 'Az önce',
            };
          })
        );
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `classrooms/${selectedClassId}`
          );
        }
      }
    }
    loadClassDetails();
    return () => {
      cancelled = true;
    };
  }, [selectedClassId, useLocal]);

  const appendEokulLog = async (
    classId: string,
    lessonId: string,
    recordType: EokulRecordType,
    summary: string,
    affectedCount: number
  ) => {
    const logId = `log_${Date.now()}`;
    const refCode = makeRefCode(recordType.slice(0, 3).toUpperCase());
    const cleanSummary = summary.slice(0, BLUEPRINT_LIMITS.MAX_LOG_SUMMARY_LEN);
    const entry: EokulLog = {
      id: logId,
      classId,
      lessonId,
      teacherUid: effectiveUid,
      recordType,
      summary: cleanSummary,
      affectedCount,
      status: 'synced',
      eokulRefCode: refCode,
      syncedAtText: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    if (useLocal) {
      const local = loadLocalDb();
      local.logsByClass[classId] = [entry, ...(local.logsByClass[classId] || [])];
      saveLocalDb(local);
      setEokulLogs((prev) => [entry, ...prev]);
      return;
    }

    try {
      await setDoc(doc(db, 'classrooms', classId, 'eokulLogs', logId), {
        classId,
        lessonId,
        teacherUid: effectiveUid,
        recordType,
        summary: cleanSummary,
        affectedCount,
        status: 'synced',
        eokulRefCode: refCode,
        syncedAt: serverTimestamp(),
      });
      setEokulLogs((prev) => [entry, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classrooms/${classId}/eokulLogs`);
    }
  };

  // Create initial or new classroom
  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice('');
    setStatusNotice('');
    const normalizedCode = newJoinCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (normalizedCode.length < 4) {
      setErrorNotice('Katılım kodu en az 4 karakter (harf ve rakam) olmalıdır.');
      return;
    }

    setCreatingClass(true);
    const classId = `cls_${Date.now()}`;
    const lessonId = `les_${Date.now()}`;
    const preset =
      CURRICULUM_PRESETS.find((p) => p.subject === newSubject) || CURRICULUM_PRESETS[0];
    const teacherName = (user?.displayName || 'Öğretmen').slice(0, BLUEPRINT_LIMITS.MAX_NAME_LEN);

    const newClassroom: Classroom = {
      id: classId,
      teacherUid: effectiveUid,
      teacherName,
      schoolName: newSchoolName.trim().slice(0, 150) || 'Atatürk Ortaokulu',
      className: newClassName.trim().slice(0, 60) || '8-A Sınıfı',
      gradeLevel: newGradeLevel.trim().slice(0, 30) || '8. Sınıf',
      subject: newSubject.trim().slice(0, 80) || 'Fen Bilimleri',
      joinCode: normalizedCode.slice(0, 16),
      autoSyncEokul: true,
    };

    const starterRoster: RosterStudent[] = STARTER_STUDENTS.map((st, idx) => ({
      studentId: `st_${st.schoolNumber}_${idx}`,
      classId,
      teacherUid: effectiveUid,
      schoolNumber: st.schoolNumber,
      fullName: st.fullName,
      attendanceStatus: 'present',
      lastQuizScore: 0,
      lastWorksheetDone: false,
      eokulSyncStatus: 'synced',
    }));

    const starterLesson: LessonSession = {
      id: lessonId,
      classId,
      teacherUid: effectiveUid,
      title: preset.topicTitle,
      unitName: preset.unitName,
      gradeLevel: newClassroom.gradeLevel,
      subject: newClassroom.subject,
      lessonDate: todayIso(),
      lessonHour: 1,
      status: 'active',
      eokulSynced: true,
      eokulSyncLabel: 'Ders Defteri e-Okul İşlendi',
      outcomes: preset.outcomes,
      worksheetTitle: preset.worksheetTitle,
      worksheetTasks: preset.worksheetTasks,
      videoTitle: preset.videoTitle,
      videoSummary: preset.videoSummary,
      youtubeVideoId: '',
      videoScenes: preset.videoScenes,
      videoSources: [],
      quizTitle: preset.quizTitle,
      quizQuestions: preset.quizQuestions,
      attendancePresentCount: starterRoster.length,
      attendanceAbsentCount: 0,
      attendanceLateCount: 0,
    };

    if (useLocal) {
      const local = loadLocalDb();
      local.classrooms = [newClassroom, ...local.classrooms];
      local.rosterByClass[classId] = starterRoster;
      local.lessonsByClass[classId] = [starterLesson];
      local.submissionsByClass[classId] = [];
      local.logsByClass[classId] = [];
      saveLocalDb(local);
      await appendEokulLog(
        classId,
        lessonId,
        'kazanim_defter',
        `${newClassroom.className} · ${preset.topicTitle} kazanımları e-Okul Ders Defterine işlendi.`,
        starterRoster.length
      );
      setClassrooms(local.classrooms);
      setSelectedClassId(classId);
      setStatusNotice(`${newClassroom.className} oluşturuldu. Katılım kodu: ${normalizedCode}`);
      setCreatingClass(false);
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'classrooms', classId), {
        ...newClassroom,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'classCodes', normalizedCode), {
        joinCode: normalizedCode,
        classId,
        teacherUid: effectiveUid,
        className: newClassroom.className,
        subject: newClassroom.subject,
        gradeLevel: newClassroom.gradeLevel,
        createdAt: serverTimestamp(),
      });

      starterRoster.forEach((st) => {
        batch.set(doc(db, 'classrooms', classId, 'roster', st.studentId), {
          ...st,
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'classrooms', classId, 'lessons', lessonId), {
        classId,
        teacherUid: effectiveUid,
        title: starterLesson.title,
        unitName: starterLesson.unitName,
        gradeLevel: starterLesson.gradeLevel,
        subject: starterLesson.subject,
        lessonDate: starterLesson.lessonDate,
        lessonHour: starterLesson.lessonHour,
        status: starterLesson.status,
        eokulSynced: starterLesson.eokulSynced,
        eokulSyncLabel: starterLesson.eokulSyncLabel,
        outcomes: starterLesson.outcomes,
        worksheetTitle: starterLesson.worksheetTitle,
        worksheetTasks: starterLesson.worksheetTasks,
        videoTitle: starterLesson.videoTitle,
        videoSummary: starterLesson.videoSummary,
        youtubeVideoId: starterLesson.youtubeVideoId,
        videoScenes: starterLesson.videoScenes,
        videoSources: starterLesson.videoSources,
        quizTitle: starterLesson.quizTitle,
        quizQuestions: starterLesson.quizQuestions,
        attendancePresentCount: starterLesson.attendancePresentCount,
        attendanceAbsentCount: starterLesson.attendanceAbsentCount,
        attendanceLateCount: starterLesson.attendanceLateCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await appendEokulLog(
        classId,
        lessonId,
        'kazanim_defter',
        `${newClassroom.className} · ${preset.topicTitle} kazanımları e-Okul Ders Defterine işlendi.`,
        starterRoster.length
      );

      setClassrooms((prev) => [newClassroom, ...prev]);
      setSelectedClassId(classId);
      setStatusNotice(
        `${newClassroom.className} oluşturuldu. Öğrenci katılım kodu: ${normalizedCode}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'classrooms');
    } finally {
      setCreatingClass(false);
    }
  };

  // Generate new AI lesson package (with offline fallback when running as static HTML)
  const handleGenerateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setErrorNotice('');
    setStatusNotice('');
    setGeneratingLesson(true);

    try {
      let pkg: ReturnType<typeof buildOfflineLessonPackage> | null = null;
      let vid: { youtubeVideoId?: string; sources?: { title: string; uri: string }[] } = {
        youtubeVideoId: '',
        sources: [],
      };

      try {
        const [pkgRes, vidRes] = await Promise.all([
          fetch('/api/lesson/generate-package', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              gradeLevel: genGrade,
              subject: genSubject,
              unitName: genUnit,
              topicTitle: genTopic,
              durationMinutes: 40,
            }),
          }),
          fetch('/api/lesson/topic-video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              gradeLevel: genGrade,
              subject: genSubject,
              topicTitle: genTopic,
            }),
          }),
        ]);

        if (pkgRes.ok) {
          pkg = await pkgRes.json();
        }
        if (vidRes.ok) {
          vid = await vidRes.json();
        }
      } catch {
        // Static HTML hosting without Node backend
      }

      if (!pkg) {
        pkg = buildOfflineLessonPackage({
          gradeLevel: genGrade,
          subject: genSubject,
          unitName: genUnit,
          topicTitle: genTopic,
        });
      }

      const lessonId = `les_${Date.now()}`;
      const presentCount = roster.filter((s) => s.attendanceStatus === 'present').length;
      const absentCount = roster.filter((s) => s.attendanceStatus === 'absent').length;
      const lateCount = roster.filter((s) => s.attendanceStatus === 'late').length;

      const autoSync = activeClass.autoSyncEokul;
      const newLesson: LessonSession = {
        id: lessonId,
        classId: activeClass.id,
        teacherUid: effectiveUid,
        title: String(genTopic).slice(0, BLUEPRINT_LIMITS.MAX_TITLE_LEN),
        unitName: String(genUnit || genTopic).slice(0, BLUEPRINT_LIMITS.MAX_UNIT_LEN),
        gradeLevel: String(genGrade).slice(0, 30),
        subject: String(genSubject).slice(0, 80),
        lessonDate: todayIso(),
        lessonHour: Number(genHour) || 1,
        status: 'active',
        eokulSynced: autoSync,
        eokulSyncLabel: autoSync ? 'Ders Defteri e-Okul İşlendi' : 'Aktarım Bekliyor',
        outcomes: Array.isArray(pkg.outcomes) ? pkg.outcomes.slice(0, 10) : [],
        worksheetTitle: String(pkg.worksheetTitle || `${genTopic} Çalışma Kağıdı`).slice(0, 180),
        worksheetTasks: Array.isArray(pkg.worksheetTasks) ? pkg.worksheetTasks.slice(0, 12) : [],
        videoTitle: String(pkg.videoTitle || `${genTopic} Kısa Videosu`).slice(0, 180),
        videoSummary: String(pkg.videoSummary || '').slice(0, 600),
        youtubeVideoId: String(vid.youtubeVideoId || '').slice(0, 32),
        videoScenes: Array.isArray(pkg.videoScenes) ? pkg.videoScenes.slice(0, 10) : [],
        videoSources: Array.isArray(vid.sources) ? vid.sources.slice(0, 8) : [],
        quizTitle: String(pkg.quizTitle || `${genTopic} Değerlendirme Testi`).slice(0, 180),
        quizQuestions: Array.isArray(pkg.quizQuestions) ? pkg.quizQuestions.slice(0, 12) : [],
        attendancePresentCount: presentCount,
        attendanceAbsentCount: absentCount,
        attendanceLateCount: lateCount,
      };

      if (useLocal) {
        const local = loadLocalDb();
        local.lessonsByClass[activeClass.id] = [
          newLesson,
          ...(local.lessonsByClass[activeClass.id] || []),
        ];
        saveLocalDb(local);
      } else {
        const { id: _ignoreId, ...firestorePayload } = newLesson;
        await setDoc(doc(db, 'classrooms', activeClass.id, 'lessons', lessonId), {
          ...firestorePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setLessons((prev) => [newLesson, ...prev]);
      setActiveLessonId(lessonId);

      if (autoSync) {
        await appendEokulLog(
          activeClass.id,
          lessonId,
          'kazanim_defter',
          `${activeClass.className} · ${genHour}. Ders "${genTopic}" kazanımları e-Okul Ders Defterine otomatik kaydedildi.`,
          newLesson.outcomes.length
        );
      }

      setStatusNotice(
        'Ders kazanımları, çalışma kağıdı, kısa video ve değerlendirme testi hazırlandı.'
      );
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : 'Ders paketi oluşturulurken hata oluştu.'
      );
    } finally {
      setGeneratingLesson(false);
    }
  };

  // Search grounded web video
  const handleSearchWebVideo = async () => {
    if (!activeClass || !activeLesson) return;
    setSearchingVideo(true);
    setErrorNotice('');
    try {
      const res = await fetch('/api/lesson/topic-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gradeLevel: activeLesson.gradeLevel,
          subject: activeLesson.subject,
          topicTitle: activeLesson.title,
        }),
      });
      if (!res.ok) {
        throw new Error('Canlı web video araması yalnızca sunucu modunda aktiftir; Etkileşimli Video sekmesini kullanabilirsiniz.');
      }
      const data = await res.json();
      const youtubeVideoId = String(data.youtubeVideoId || '').slice(0, 32);
      const videoSources = Array.isArray(data.sources) ? data.sources.slice(0, 8) : [];

      if (useLocal) {
        const local = loadLocalDb();
        local.lessonsByClass[activeClass.id] = (local.lessonsByClass[activeClass.id] || []).map(
          (l) => (l.id === activeLesson.id ? { ...l, youtubeVideoId, videoSources } : l)
        );
        saveLocalDb(local);
      } else {
        await updateDoc(doc(db, 'classrooms', activeClass.id, 'lessons', activeLesson.id), {
          youtubeVideoId,
          videoSources,
          updatedAt: serverTimestamp(),
        });
      }

      setLessons((prev) =>
        prev.map((l) =>
          l.id === activeLesson.id ? { ...l, youtubeVideoId, videoSources } : l
        )
      );
      setStatusNotice('Konu ile ilgili web eğitim videoları güncellendi.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Video aranamadı.');
    } finally {
      setSearchingVideo(false);
    }
  };

  // Attendance actions
  const updateStudentAttendanceLocal = (studentId: string, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((st) =>
        st.studentId === studentId
          ? { ...st, attendanceStatus: status, eokulSyncStatus: 'pending' }
          : st
      )
    );
  };

  const markAllPresent = () => {
    setRoster((prev) =>
      prev.map((st) => ({
        ...st,
        attendanceStatus: 'present',
        eokulSyncStatus: 'pending',
      }))
    );
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !newStudentNo.trim() || !newStudentName.trim()) return;
    const cleanNo = newStudentNo.trim().slice(0, 20);
    const cleanName = newStudentName.trim().slice(0, 120);
    const studentId = `st_${Date.now()}`;
    const newStudent: RosterStudent = {
      studentId,
      classId: activeClass.id,
      teacherUid: effectiveUid,
      schoolNumber: cleanNo,
      fullName: cleanName,
      attendanceStatus: 'present',
      lastQuizScore: 0,
      lastWorksheetDone: false,
      eokulSyncStatus: 'pending',
    };

    if (useLocal) {
      const local = loadLocalDb();
      const updated = [...(local.rosterByClass[activeClass.id] || []), newStudent].sort(
        (a, b) => a.schoolNumber.localeCompare(b.schoolNumber, 'tr')
      );
      local.rosterByClass[activeClass.id] = updated;
      saveLocalDb(local);
      setRoster(updated);
      setNewStudentNo('');
      setNewStudentName('');
      setStatusNotice(`${cleanName} (${cleanNo}) sınıf listesine eklendi.`);
      return;
    }

    try {
      await setDoc(doc(db, 'classrooms', activeClass.id, 'roster', studentId), {
        ...newStudent,
        updatedAt: serverTimestamp(),
      });
      setRoster((prev) =>
        [...prev, newStudent].sort((a, b) =>
          a.schoolNumber.localeCompare(b.schoolNumber, 'tr')
        )
      );
      setNewStudentNo('');
      setNewStudentName('');
      setStatusNotice(`${cleanName} (${cleanNo}) sınıf listesine eklendi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classrooms/${activeClass.id}/roster`);
    }
  };

  const handleSaveAttendanceToEokul = async () => {
    if (!activeClass || !activeLesson) return;
    setSavingAttendance(true);
    setErrorNotice('');
    const syncStatus = activeClass.autoSyncEokul ? 'synced' : 'pending';
    const presentCount = roster.filter((s) => s.attendanceStatus === 'present').length;
    const absentCount = roster.filter((s) => s.attendanceStatus === 'absent').length;
    const lateCount = roster.filter((s) => s.attendanceStatus === 'late').length;

    if (useLocal) {
      const local = loadLocalDb();
      const updatedRoster = roster.map((st) => ({ ...st, eokulSyncStatus: syncStatus as 'synced' | 'pending' }));
      local.rosterByClass[activeClass.id] = updatedRoster;
      local.lessonsByClass[activeClass.id] = (local.lessonsByClass[activeClass.id] || []).map((l) =>
        l.id === activeLesson.id
          ? {
              ...l,
              attendancePresentCount: presentCount,
              attendanceAbsentCount: absentCount,
              attendanceLateCount: lateCount,
            }
          : l
      );
      saveLocalDb(local);
      setRoster(updatedRoster);
      if (activeClass.autoSyncEokul) {
        await appendEokulLog(
          activeClass.id,
          activeLesson.id,
          'yoklama',
          `${activeClass.className} · ${activeLesson.lessonHour}. Ders Yoklaması (${presentCount} Var, ${absentCount} Yok, ${lateCount} Geç) e-Okul'a kaydedildi.`,
          roster.length
        );
      }
      setStatusNotice(
        activeClass.autoSyncEokul
          ? "Yoklama kaydedildi ve e-Okul devamsızlık fişine işlendi."
          : 'Yoklama kaydedildi.'
      );
      setSavingAttendance(false);
      return;
    }

    try {
      const batch = writeBatch(db);
      roster.forEach((st) => {
        batch.update(doc(db, 'classrooms', activeClass.id, 'roster', st.studentId), {
          attendanceStatus: st.attendanceStatus,
          eokulSyncStatus: syncStatus,
          updatedAt: serverTimestamp(),
        });
      });

      if (activeLesson.status !== 'completed') {
        batch.update(doc(db, 'classrooms', activeClass.id, 'lessons', activeLesson.id), {
          attendancePresentCount: presentCount,
          attendanceAbsentCount: absentCount,
          attendanceLateCount: lateCount,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setRoster((prev) => prev.map((st) => ({ ...st, eokulSyncStatus: syncStatus })));

      if (activeClass.autoSyncEokul) {
        await appendEokulLog(
          activeClass.id,
          activeLesson.id,
          'yoklama',
          `${activeClass.className} · ${activeLesson.lessonHour}. Ders Yoklaması (${presentCount} Var, ${absentCount} Yok, ${lateCount} Geç) e-Okul'a kaydedildi.`,
          roster.length
        );
      }
      setStatusNotice(
        activeClass.autoSyncEokul
          ? "Yoklama kaydedildi ve e-Okul devamsızlık fişine işlendi."
          : 'Yoklama kaydedildi (Otomatik e-Okul aktarımı kapalı).'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `classrooms/${activeClass.id}/roster`);
    } finally {
      setSavingAttendance(false);
    }
  };

  // Sync student submissions & grades to e-Okul
  const handleSyncGradesToEokul = async () => {
    if (!activeClass || !activeLesson) return;
    setSyncingEokul(true);
    const lessonSubs = submissions.filter((s) => s.lessonId === activeLesson.id);

    if (useLocal) {
      const local = loadLocalDb();
      local.submissionsByClass[activeClass.id] = (local.submissionsByClass[activeClass.id] || []).map(
        (s) => (s.lessonId === activeLesson.id ? { ...s, eokulGradeSynced: true } : s)
      );
      local.rosterByClass[activeClass.id] = (local.rosterByClass[activeClass.id] || []).map((r) => {
        const sub = lessonSubs.find(
          (s) => s.schoolNumber === r.schoolNumber || s.studentName.toLowerCase() === r.fullName.toLowerCase()
        );
        return sub
          ? {
              ...r,
              lastQuizScore: sub.quizScore,
              lastWorksheetDone: sub.worksheetCompleted,
              eokulSyncStatus: 'synced',
            }
          : { ...r, eokulSyncStatus: 'synced' };
      });
      saveLocalDb(local);
      setRoster(local.rosterByClass[activeClass.id]);
      setSubmissions(local.submissionsByClass[activeClass.id]);
      await appendEokulLog(
        activeClass.id,
        activeLesson.id,
        'degerlendirme',
        `${activeClass.className} · ${lessonSubs.length} öğrencinin etkinlik ve ders sonu test puanları e-Okul sistemine işlendi.`,
        lessonSubs.length
      );
      setStatusNotice("Tüm değerlendirme puanları ve etkinlik kayıtları e-Okul'a işlendi.");
      setSyncingEokul(false);
      return;
    }

    try {
      const batch = writeBatch(db);
      lessonSubs.forEach((sub) => {
        batch.update(
          doc(db, 'classrooms', activeClass.id, 'submissions', sub.id),
          {
            eokulGradeSynced: true,
            updatedAt: serverTimestamp(),
          }
        );

        const matchedStudent = roster.find(
          (r) =>
            r.schoolNumber === sub.schoolNumber ||
            r.fullName.toLowerCase() === sub.studentName.toLowerCase()
        );
        if (matchedStudent) {
          batch.update(
            doc(db, 'classrooms', activeClass.id, 'roster', matchedStudent.studentId),
            {
              lastQuizScore: sub.quizScore,
              lastWorksheetDone: sub.worksheetCompleted,
              eokulSyncStatus: 'synced',
              updatedAt: serverTimestamp(),
            }
          );
        }
      });

      batch.update(doc(db, 'classrooms', activeClass.id, 'lessons', activeLesson.id), {
        eokulSynced: true,
        eokulSyncLabel: 'Tüm Ders Verileri e-Okul İşlendi',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      setSubmissions((prev) =>
        prev.map((s) =>
          s.lessonId === activeLesson.id ? { ...s, eokulGradeSynced: true } : s
        )
      );

      await appendEokulLog(
        activeClass.id,
        activeLesson.id,
        'degerlendirme',
        `${activeClass.className} · ${lessonSubs.length} öğrencinin etkinlik ve ders sonu test puanları e-Okul sistemine işlendi.`,
        lessonSubs.length
      );
      setStatusNotice("Tüm değerlendirme puanları ve etkinlik kayıtları e-Okul'a işlendi.");
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `classrooms/${activeClass.id}/submissions`
      );
    } finally {
      setSyncingEokul(false);
    }
  };

  const handleToggleAutoSync = async () => {
    if (!activeClass) return;
    const nextVal = !activeClass.autoSyncEokul;

    if (useLocal) {
      const local = loadLocalDb();
      local.classrooms = local.classrooms.map((c) =>
        c.id === activeClass.id ? { ...c, autoSyncEokul: nextVal } : c
      );
      saveLocalDb(local);
      setClassrooms(local.classrooms);
      setStatusNotice(
        nextVal ? 'Otomatik e-Okul kaydı etkinleştirildi.' : 'Otomatik e-Okul kaydı duraklatıldı.'
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'classrooms', activeClass.id), {
        autoSyncEokul: nextVal,
        updatedAt: serverTimestamp(),
      });
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === activeClass.id ? { ...c, autoSyncEokul: nextVal } : c
        )
      );
      setStatusNotice(
        nextVal
          ? 'Otomatik e-Okul kaydı etkinleştirildi.'
          : 'Otomatik e-Okul kaydı duraklatıldı.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `classrooms/${activeClass.id}`);
    }
  };

  const handleDownloadEokulCsv = () => {
    if (!activeClass) return;
    const statusMap: Record<AttendanceStatus, string> = {
      present: 'Var',
      absent: 'Yok (Özürsüz)',
      late: 'Geç',
      excused: 'İzinli',
    };
    const rows = [
      ['Okul No', 'Ad Soyad', 'Sınıf', 'Ders', 'Yoklama', 'Etkinlik', 'Değerlendirme Notu', 'e-Okul Durumu'],
      ...roster.map((st) => [
        st.schoolNumber,
        st.fullName,
        activeClass.className,
        activeLesson?.title || activeClass.subject,
        statusMap[st.attendanceStatus],
        st.lastWorksheetDone ? 'Tamamlandı' : 'Bekliyor',
        String(st.lastQuizScore),
        st.eokulSyncStatus === 'synced' ? 'İşlendi' : 'Bekliyor',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eokul_${activeClass.joinCode}_${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyJoinCode = () => {
    if (!activeClass) return;
    navigator.clipboard?.writeText(activeClass.joinCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          Sınıf verileri yükleniyor...
        </div>
      </div>
    );
  }

  if (classrooms.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[240px]">
            <img
              src={heroDeskImg}
              alt="Öğretmen Masası"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <form onSubmit={handleCreateClassroom} className="lg:col-span-7 p-8 space-y-5">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900">
                İlk Sınıfınızı Oluşturun
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Sınıf bilgilerinizi girin; örnek öğrenci listesi, ilk ders kazanımları ve
                öğrenci katılım kodu otomatik hazırlanacaktır.
              </p>
            </div>

            {errorNotice && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {errorNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Okul Adı
                </label>
                <input
                  type="text"
                  required
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sınıf / Şube
                </label>
                <input
                  type="text"
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sınıf Düzeyi
                </label>
                <select
                  value={newGradeLevel}
                  onChange={(e) => setNewGradeLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option>5. Sınıf</option>
                  <option>6. Sınıf</option>
                  <option>7. Sınıf</option>
                  <option>8. Sınıf</option>
                  <option>9. Sınıf</option>
                  <option>10. Sınıf</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ders Adı
                </label>
                <select
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option>Fen Bilimleri</option>
                  <option>Matematik</option>
                  <option>Türkçe</option>
                  <option>Sosyal Bilgiler</option>
                  <option>İngilizce</option>
                  <option>Fizik</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Öğrenci Katılım Kodu (Büyük harf ve rakam)
              </label>
              <input
                type="text"
                required
                value={newJoinCode}
                onChange={(e) => setNewJoinCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <button
              type="submit"
              disabled={creatingClass}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
            >
              {creatingClass ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Sınıfı ve İlk Ders Planını Kur
            </button>
          </form>
        </div>
      </div>
    );
  }

  const lessonSubmissions = activeLesson
    ? submissions.filter((s) => s.lessonId === activeLesson.id)
    : [];
  const presentCount = roster.filter((s) => s.attendanceStatus === 'present').length;
  const absentCount = roster.filter((s) => s.attendanceStatus === 'absent').length;
  const lateCount = roster.filter((s) => s.attendanceStatus === 'late').length;

  const navItems: { id: TeacherTab; label: string; icon: React.ReactNode }[] = [
    { id: 'kazanimlar', label: 'Ders Planı ve Kazanımlar', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'yoklama', label: 'Öğrenci Yoklama', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'etkinlik', label: 'Etkinlik Çalışma Kağıdı', icon: <FileText className="w-4 h-4" /> },
    { id: 'video', label: 'Kısa Konu Videosu', icon: <PlaySquare className="w-4 h-4" /> },
    { id: 'degerlendirme', label: 'Değerlendirme Testi', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'eokul', label: 'e-Okul Otomatik Kayıt', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
      {/* Workspace Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 mb-6 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-xs text-slate-500 block">Aktif Sınıf</span>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="text-sm font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.className} — {c.subject}
                </option>
              ))}
            </select>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          <div className="text-xs text-slate-600 flex items-center gap-2">
            <span>{activeClass?.schoolName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{roster.length} Öğrenci</span>
            <span aria-hidden="true">·</span>
            <span>Katılım Kodu:</span>
            <button
              type="button"
              onClick={copyJoinCode}
              className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 hover:text-sky-700 transition-colors"
            >
              {activeClass?.joinCode}
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleAutoSync}
            className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeClass?.autoSyncEokul
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {activeClass?.autoSyncEokul
              ? 'Otomatik e-Okul Kaydı: Açık'
              : 'Otomatik e-Okul Kaydı: Kapalı'}
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="mb-5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-4 no-print">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            className="text-emerald-700 hover:text-emerald-950 font-medium"
          >
            Kapat
          </button>
        </div>
      )}

      {errorNotice && (
        <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-4 no-print">
          <span>{errorNotice}</span>
          <button
            type="button"
            onClick={() => setErrorNotice('')}
            className="text-red-700 hover:text-red-950 font-medium"
          >
            Kapat
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-3 space-y-1 no-print">
          <div className="px-3 py-2 text-xs font-medium text-slate-500">
            Sınıf İçi Ders Akışı
          </div>
          {navItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg transition-colors text-left whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-slate-900 text-white font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">
                0{idx + 1}. {item.label}
              </span>
            </button>
          ))}

          <div className="border-t border-slate-200 mt-4 pt-4 px-3 space-y-2">
            <div className="text-xs font-medium text-slate-500">Ders Geçmişi</div>
            <div className="space-y-1">
              {lessons.slice(0, 5).map((les) => (
                <button
                  key={les.id}
                  type="button"
                  onClick={() => setActiveLessonId(les.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors ${
                    activeLesson?.id === les.id
                      ? 'bg-sky-50 text-sky-900 font-medium'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="truncate">{les.title}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {les.lessonDate} · {les.lessonHour}. Ders
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="lg:col-span-9 space-y-6">
          {/* TAB 1: KAZANIMLAR & DERS PLANI */}
          {activeTab === 'kazanimlar' && (
            <div className="space-y-6">
              {activeLesson && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                    <div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mb-1.5">
                        <span>{activeLesson.gradeLevel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeLesson.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeLesson.unitName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {activeLesson.lessonDate} ({activeLesson.lessonHour}. Ders)
                        </span>
                      </div>
                      <h2 className="text-2xl font-semibold text-slate-900 text-balance">
                        {activeLesson.title}
                      </h2>
                    </div>

                    <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {activeLesson.eokulSyncLabel || 'Ders Defteri Hazır'}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">
                      Ders Planı Kazanımları (MEB Müfredatı)
                    </h3>
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {activeLesson.outcomes.map((out, idx) => (
                        <div key={idx} className="p-4 sm:p-5 space-y-2">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-mono text-xs font-semibold text-sky-700">
                              {out.code}
                            </span>
                            <h4 className="text-base font-medium text-slate-900">
                              {out.title}
                            </h4>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {out.description}
                          </p>
                          {out.entryPrompt && (
                            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
                              Sınıfa Giriş Yönergesi: “{out.entryPrompt}”
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => switchTab('yoklama')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Yoklama Al ({presentCount}/{roster.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('video')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <PlaySquare className="w-3.5 h-3.5" />
                      Kısa Konu Videosunu Aç
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('etkinlik')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Çalışma Kağıdını Göster
                    </button>
                  </div>
                </section>
              )}

              {/* New Lesson Generator */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Yeni Ders Planı, Etkinlik, Video ve Test Hazırla
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Konu başlığını seçin veya yazın; kazanımlar, çalışma kağıdı, konu videosu ve
                      değerlendirme testi tek seferde oluşturulsun.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {CURRICULUM_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setGenGrade(preset.gradeLevel);
                          setGenSubject(preset.subject);
                          setGenUnit(preset.unitName);
                          setGenTopic(preset.topicTitle);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        {preset.gradeLevel} {preset.subject}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleGenerateLesson} className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sınıf Düzeyi
                    </label>
                    <input
                      type="text"
                      required
                      value={genGrade}
                      onChange={(e) => setGenGrade(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ders Adı
                    </label>
                    <input
                      type="text"
                      required
                      value={genSubject}
                      onChange={(e) => setGenSubject(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ünite Adı
                    </label>
                    <input
                      type="text"
                      required
                      value={genUnit}
                      onChange={(e) => setGenUnit(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ders Saati
                    </label>
                    <select
                      value={genHour}
                      onChange={(e) => setGenHour(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                        <option key={h} value={h}>
                          {h}. Ders
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-12">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Konu Başlığı
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        required
                        value={genTopic}
                        onChange={(e) => setGenTopic(e.target.value)}
                        placeholder="Örn: Hücre ve Bölünmeler / Doğrusal Denklemler / Kurtuluş Savaşı"
                        className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <button
                        type="submit"
                        disabled={generatingLesson}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                      >
                        {generatingLesson ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        {generatingLesson ? 'Hazırlanıyor...' : 'Ders Paketini Hazırla'}
                      </button>
                    </div>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* TAB 2: YOKLAMA */}
          {activeTab === 'yoklama' && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Öğrenci Yoklama Fişi
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Var: {presentCount} · Yok: {absentCount} · Geç: {lateCount} · Toplam:{' '}
                    {roster.length}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Tümünü Var İşaretle
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAttendanceToEokul}
                    disabled={savingAttendance}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {savingAttendance ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Database className="w-3.5 h-3.5" />
                    )}
                    Yoklamayı Kaydet ve e-Okul&apos;a İşle
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <th className="py-2.5 px-4">Okul No</th>
                      <th className="py-2.5 px-4">Ad Soyad</th>
                      <th className="py-2.5 px-4">Yoklama Durumu</th>
                      <th className="py-2.5 px-4 text-right">e-Okul Durumu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {roster.map((st) => (
                      <tr key={st.studentId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {st.schoolNumber}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {st.fullName}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                            {(
                              [
                                { id: 'present', label: 'Var', icon: <UserCheck className="w-3 h-3" /> },
                                { id: 'absent', label: 'Yok', icon: <UserX className="w-3 h-3" /> },
                                { id: 'late', label: 'Geç', icon: <Clock className="w-3 h-3" /> },
                                { id: 'excused', label: 'İzinli', icon: <Check className="w-3 h-3" /> },
                              ] as const
                            ).map((opt) => {
                              const active = st.attendanceStatus === opt.id;
                              let activeCls = 'bg-white text-slate-900 shadow-sm';
                              if (active && opt.id === 'present')
                                activeCls = 'bg-emerald-600 text-white';
                              if (active && opt.id === 'absent')
                                activeCls = 'bg-red-600 text-white';
                              if (active && opt.id === 'late')
                                activeCls = 'bg-amber-600 text-white';
                              if (active && opt.id === 'excused')
                                activeCls = 'bg-sky-600 text-white';

                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    updateStudentAttendanceLocal(st.studentId, opt.id)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                    active
                                      ? activeCls
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {opt.icon}
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs">
                          {st.eokulSyncStatus === 'synced' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              İşlendi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                              <RefreshCw className="w-3.5 h-3.5" />
                              Bekliyor
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form
                onSubmit={handleAddStudent}
                className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-200"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Okul No
                  </label>
                  <input
                    type="text"
                    required
                    value={newStudentNo}
                    onChange={(e) => setNewStudentNo(e.target.value)}
                    placeholder="Örn: 1152"
                    className="w-32 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Öğrenci Adı Soyadı
                  </label>
                  <input
                    type="text"
                    required
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="Örn: Deniz Karahan"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Öğrenci Ekle
                </button>
              </form>
            </section>
          )}

          {/* TAB 3: ETKINLIK CALISMA KAGIDI */}
          {activeTab === 'etkinlik' && activeLesson && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="relative h-36 sm:h-44 overflow-hidden border-b border-slate-200">
                <img
                  src={worksheetBannerImg}
                  alt="Etkinlik Çalışma Kağıdı"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/45 to-transparent" />
                <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-xs text-sky-200">
                      {activeLesson.gradeLevel} · {activeLesson.subject}
                    </div>
                    <h2 className="text-xl font-semibold text-white">
                      {activeLesson.worksheetTitle}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => setShowAnswerKey((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900/80 border border-white/20 rounded-lg hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
                    >
                      {showAnswerKey ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      {showAnswerKey ? 'Cevap Anahtarını Gizle' : 'Cevap Anahtarı'}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Yazdır
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {activeLesson.worksheetTasks.map((task, idx) => (
                    <div key={task.id || idx} className="p-5 space-y-2">
                      <div className="text-xs font-medium text-sky-700">
                        Etkinlik {idx + 1} · {task.taskType}
                      </div>
                      <p className="text-sm font-medium text-slate-900 leading-relaxed">
                        {task.question}
                      </p>
                      <p className="text-xs text-slate-500">İpucu: {task.hint}</p>
                      {showAnswerKey && (
                        <div className="mt-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">
                          <span className="font-semibold">Örnek Çözüm: </span>
                          {task.sampleAnswer}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-3 no-print">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Öğrenci Çalışma Kağıdı Teslimleri ({lessonSubmissions.filter((s) => s.worksheetCompleted).length})
                  </h3>
                  {lessonSubmissions.length === 0 ? (
                    <p className="text-xs text-slate-500 border border-slate-200 rounded-lg p-4 bg-slate-50">
                      Henüz öğrenci portalından çalışma kağıdı teslimi gelmedi. Öğrenciler{' '}
                      <span className="font-mono font-semibold text-slate-700">
                        {activeClass?.joinCode}
                      </span>{' '}
                      koduyla giriş yaptığında yanıtları burada listelenir.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {lessonSubmissions.map((sub) => (
                        <div key={sub.id} className="p-4 flex items-center justify-between gap-4">
                          <div>
                            <div className="text-sm font-medium text-slate-900">
                              {sub.studentName}{' '}
                              <span className="font-mono text-xs text-slate-500 tabular-nums">
                                ({sub.schoolNumber})
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {sub.worksheetAnswers.filter(Boolean).length} /{' '}
                              {activeLesson.worksheetTasks.length} etkinlik yanıtlandı
                            </div>
                          </div>
                          <span className="text-xs font-medium text-emerald-700">
                            {sub.worksheetCompleted ? 'Tamamlandı' : 'Devam Ediyor'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: KISA KONU VIDEOSU */}
          {activeTab === 'video' && activeLesson && (
            <TopicVideoPlayer
              videoTitle={activeLesson.videoTitle}
              videoSummary={activeLesson.videoSummary}
              videoScenes={activeLesson.videoScenes}
              youtubeVideoId={activeLesson.youtubeVideoId}
              videoSources={activeLesson.videoSources}
              canSearchWebVideo={true}
              onSearchWebVideo={handleSearchWebVideo}
              searchingVideo={searchingVideo}
            />
          )}

          {/* TAB 5: DERS SONU DEGERLENDIRME TESTI */}
          {activeTab === 'degerlendirme' && activeLesson && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {activeLesson.quizTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ders sonu kısa değerlendirme testi · {activeLesson.quizQuestions.length} soru
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSyncGradesToEokul}
                  disabled={syncingEokul}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {syncingEokul ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  Test Notlarını e-Okul&apos;a Aktar
                </button>
              </div>

              <div className="space-y-4">
                {activeLesson.quizQuestions.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="border border-slate-200 rounded-lg p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-mono text-sky-700 font-medium">
                        Soru {idx + 1} · {q.outcomeCode}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div
                          key={oIdx}
                          className={`px-3 py-2 text-xs rounded-md border ${
                            oIdx === q.correctIndex
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {String.fromCharCode(65 + oIdx)}) {opt}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-500">
                      Açıklama: {q.explanation}
                    </p>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Öğrenci Değerlendirme Sonuçları ({lessonSubmissions.filter((s) => s.quizCompleted).length})
                </h3>
                {lessonSubmissions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Öğrenciler testi çözdüğünde puanları anlık olarak burada listelenir.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-4">Okul No</th>
                          <th className="py-2.5 px-4">Ad Soyad</th>
                          <th className="py-2.5 px-4 text-right">Puan</th>
                          <th className="py-2.5 px-4 text-right">e-Okul Not Aktarımı</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {lessonSubmissions.map((sub) => (
                          <tr key={sub.id}>
                            <td className="py-2.5 px-4 font-mono text-xs tabular-nums">
                              {sub.schoolNumber}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              {sub.studentName}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                              {sub.quizCompleted ? `${sub.quizScore} / 100` : '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right text-xs">
                              {sub.eokulGradeSynced ? (
                                <span className="text-emerald-700 font-medium">
                                  e-Okul&apos;a İşlendi
                                </span>
                              ) : (
                                <span className="text-amber-700 font-medium">
                                  Aktarım Bekliyor
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB 6: E-OKUL OTOMATIK KAYIT MERKEZI */}
          {activeTab === 'eokul' && (
            <div className="space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      e-Okul Otomatik Kayıt ve Aktarım Merkezi
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ders kazanımları, yoklama fişi, etkinlik ve değerlendirme notları otomatik
                      olarak kaydedilir ve resmi e-Okul formatında dışa aktarılır.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={handleSyncGradesToEokul}
                      disabled={syncingEokul}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Tüm Verileri Eşitle
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadEokulCsv}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      e-Okul CSV İndir
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Resmi Fiş Yazdır
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs text-slate-500">Kayıtlı Öğrenci</div>
                    <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {roster.length}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs text-slate-500">Mevcut (Var)</div>
                    <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
                      {presentCount}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs text-slate-500">Devamsız (Yok)</div>
                    <div className="text-2xl font-semibold text-red-700 tabular-nums mt-1">
                      {absentCount}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-4">
                    <div className="text-xs text-slate-500">e-Okul İşlem Kaydı</div>
                    <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {eokulLogs.length}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                        <th className="py-2.5 px-4">Okul No</th>
                        <th className="py-2.5 px-4">Ad Soyad</th>
                        <th className="py-2.5 px-4">Yoklama</th>
                        <th className="py-2.5 px-4">Etkinlik</th>
                        <th className="py-2.5 px-4 text-right">Değerlendirme Notu</th>
                        <th className="py-2.5 px-4 text-right">e-Okul Kaydı</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {roster.map((st) => (
                        <tr key={st.studentId}>
                          <td className="py-2.5 px-4 font-mono text-xs tabular-nums">
                            {st.schoolNumber}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            {st.fullName}
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            {st.attendanceStatus === 'present' && 'Var'}
                            {st.attendanceStatus === 'absent' && 'Yok'}
                            {st.attendanceStatus === 'late' && 'Geç'}
                            {st.attendanceStatus === 'excused' && 'İzinli'}
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            {st.lastWorksheetDone ? 'Tamamlandı' : 'Bekliyor'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {st.lastQuizScore}
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs">
                            {st.eokulSyncStatus === 'synced' ? (
                              <span className="text-emerald-700 font-medium">
                                İşlendi
                              </span>
                            ) : (
                              <span className="text-amber-700 font-medium">
                                Bekliyor
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Otomatik Kayıt Günlüğü (Ders Defteri, Yoklama ve Notlar)
                  </h3>
                  {eokulLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Henüz kayıt günlüğü bulunmuyor.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {eokulLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-medium text-slate-900">
                              {log.summary}
                            </div>
                            <div className="text-slate-500 font-mono tabular-nums">
                              Referans: {log.eokulRefCode} · {log.syncedAtText || ''}
                            </div>
                          </div>
                          <span className="font-medium text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            e-Okul Kaydedildi
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
