import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  PlaySquare,
  CheckCircle2,
  LogIn,
  Send,
  Sparkles,
  Loader2,
  Lightbulb,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { loadLocalDb, saveLocalDb } from '../localClassroomStore';
import type {
  Enrollment,
  LessonSession,
  StudentSubmission,
} from '../types';
import { TopicVideoPlayer } from './TopicVideoPlayer';

interface StudentWorkspaceProps {
  user: User | null;
  isLocalMode?: boolean;
}

type StudentTab = 'video' | 'etkinlik' | 'test';

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  user,
  isLocalMode = false,
}) => {
  const useLocal = isLocalMode || !user;
  const effectiveUid = user?.uid || 'local_student';

  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [lessons, setLessons] = useState<LessonSession[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [submission, setSubmission] = useState<StudentSubmission | null>(null);

  const [activeTab, setActiveTab] = useState<StudentTab>('video');

  // Join class form
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [schoolNoInput, setSchoolNoInput] = useState('1042');
  const [studentNameInput, setStudentNameInput] = useState(
    user?.displayName || 'Zeynep Kaya'
  );
  const [joining, setJoining] = useState(false);

  // Worksheet & Quiz state
  const [worksheetDraft, setWorksheetDraft] = useState<string[]>([]);
  const [showHints, setShowHints] = useState<Record<number, boolean>>({});
  const [savingWorksheet, setSavingWorksheet] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ score: number; feedback: string } | null>(
    null
  );

  const [quizDraft, setQuizDraft] = useState<Record<number, number>>({});
  const [savingQuiz, setSavingQuiz] = useState(false);

  const [statusNotice, setStatusNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Load student enrollments
  useEffect(() => {
    let cancelled = false;
    async function loadEnrollments() {
      setLoading(true);
      if (useLocal) {
        const local = loadLocalDb();
        if (cancelled) return;
        const autoEnrollments: Enrollment[] = local.classrooms.map((c) => ({
          id: `${c.id}_${effectiveUid}`,
          classId: c.id,
          joinCode: c.joinCode,
          studentUid: effectiveUid,
          studentName: studentNameInput || 'Zeynep Kaya',
          schoolNumber: schoolNoInput || '1042',
          className: c.className,
          subject: c.subject,
          teacherUid: c.teacherUid,
        }));
        setEnrollments(autoEnrollments);
        if (autoEnrollments.length > 0 && !selectedClassId) {
          setSelectedClassId(autoEnrollments[0].classId);
        }
        setLoading(false);
        return;
      }

      try {
        const q = query(
          collection(db, 'enrollments'),
          where('studentUid', '==', effectiveUid),
          limit(20)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const list: Enrollment[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            classId: String(x.classId || ''),
            joinCode: String(x.joinCode || ''),
            studentUid: String(x.studentUid || ''),
            studentName: String(x.studentName || ''),
            schoolNumber: String(x.schoolNumber || ''),
            className: String(x.className || ''),
            subject: String(x.subject || ''),
            teacherUid: String(x.teacherUid || ''),
          };
        });
        setEnrollments(list);
        if (list.length > 0 && !selectedClassId) {
          setSelectedClassId(list[0].classId);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, 'enrollments');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadEnrollments();
    return () => {
      cancelled = true;
    };
  }, [effectiveUid, selectedClassId, useLocal, studentNameInput, schoolNoInput]);

  const activeEnrollment =
    enrollments.find((e) => e.classId === selectedClassId) || null;
  const activeLesson =
    lessons.find((l) => l.id === activeLessonId) || lessons[0] || null;

  // Load lessons for selected class
  useEffect(() => {
    if (!selectedClassId) return;
    let cancelled = false;

    async function loadLessons() {
      if (useLocal) {
        const local = loadLocalDb();
        if (cancelled) return;
        const list = local.lessonsByClass[selectedClassId] || [];
        setLessons(list);
        if (list.length > 0) {
          setActiveLessonId((prev) =>
            list.some((l) => l.id === prev) ? prev : list[0].id
          );
        }
        return;
      }

      try {
        const q = query(
          collection(db, 'classrooms', selectedClassId, 'lessons'),
          orderBy('createdAt', 'desc'),
          limit(15)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const list: LessonSession[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            classId: selectedClassId,
            teacherUid: String(x.teacherUid || ''),
            title: String(x.title || ''),
            unitName: String(x.unitName || ''),
            gradeLevel: String(x.gradeLevel || ''),
            subject: String(x.subject || ''),
            lessonDate: String(x.lessonDate || ''),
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
        setLessons(list);
        if (list.length > 0) {
          setActiveLessonId(list[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `classrooms/${selectedClassId}/lessons`
          );
        }
      }
    }
    loadLessons();
    return () => {
      cancelled = true;
    };
  }, [selectedClassId, useLocal]);

  // Load submission for active lesson
  useEffect(() => {
    if (!selectedClassId || !activeLesson) return;
    let cancelled = false;

    async function loadSubmission() {
      const subId = `${activeLesson!.id}_${effectiveUid}`;

      if (useLocal) {
        const local = loadLocalDb();
        if (cancelled) return;
        const found = (local.submissionsByClass[selectedClassId] || []).find(
          (s) => s.id === subId
        );
        if (found) {
          setSubmission(found);
          setWorksheetDraft(
            activeLesson!.worksheetTasks.map((_t, i) => found.worksheetAnswers[i] || '')
          );
          const quizMap: Record<number, number> = {};
          found.quizAnswers.forEach((ans, idx) => {
            if (ans >= 0) quizMap[idx] = ans;
          });
          setQuizDraft(quizMap);
        } else {
          setSubmission(null);
          setWorksheetDraft(activeLesson!.worksheetTasks.map(() => ''));
          setQuizDraft({});
        }
        setAiFeedback(null);
        return;
      }

      try {
        const snap = await getDoc(
          doc(db, 'classrooms', selectedClassId, 'submissions', subId)
        );
        if (cancelled) return;
        if (snap.exists()) {
          const x = snap.data();
          const loaded: StudentSubmission = {
            id: snap.id,
            classId: selectedClassId,
            lessonId: activeLesson!.id,
            studentUid: effectiveUid,
            studentName: String(x.studentName || ''),
            schoolNumber: String(x.schoolNumber || ''),
            teacherUid: String(x.teacherUid || ''),
            worksheetAnswers: Array.isArray(x.worksheetAnswers)
              ? x.worksheetAnswers
              : [],
            worksheetCompleted: Boolean(x.worksheetCompleted),
            quizAnswers: Array.isArray(x.quizAnswers) ? x.quizAnswers : [],
            quizScore: Number(x.quizScore || 0),
            quizTotal: Number(x.quizTotal || 0),
            quizCompleted: Boolean(x.quizCompleted),
            eokulGradeSynced: Boolean(x.eokulGradeSynced),
          };
          setSubmission(loaded);
          setWorksheetDraft(
            activeLesson!.worksheetTasks.map(
              (_t, i) => loaded.worksheetAnswers[i] || ''
            )
          );
          const quizMap: Record<number, number> = {};
          loaded.quizAnswers.forEach((ans, idx) => {
            if (ans >= 0) quizMap[idx] = ans;
          });
          setQuizDraft(quizMap);
        } else {
          setSubmission(null);
          setWorksheetDraft(activeLesson!.worksheetTasks.map(() => ''));
          setQuizDraft({});
        }
        setAiFeedback(null);
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(
            err,
            OperationType.GET,
            `classrooms/${selectedClassId}/submissions/${subId}`
          );
        }
      }
    }
    loadSubmission();
    return () => {
      cancelled = true;
    };
  }, [selectedClassId, activeLesson, effectiveUid, useLocal]);

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice('');
    setStatusNotice('');
    const code = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const schoolNo = schoolNoInput.trim().slice(0, 20);
    const sName = studentNameInput.trim().slice(0, 120) || 'Öğrenci';
    if (code.length < 4 || !schoolNo) {
      setErrorNotice('Lütfen geçerli bir sınıf katılım kodu ve okul numarası girin.');
      return;
    }

    setJoining(true);

    if (useLocal) {
      const local = loadLocalDb();
      const cls = local.classrooms.find((c) => c.joinCode === code);
      if (!cls) {
        setErrorNotice(`"${code}" koduna ait yerel sınıf bulunamadı.`);
        setJoining(false);
        return;
      }
      const enrollmentId = `${cls.id}_${effectiveUid}`;
      const newEnrollment: Enrollment = {
        id: enrollmentId,
        classId: cls.id,
        joinCode: code,
        studentUid: effectiveUid,
        studentName: sName,
        schoolNumber: schoolNo,
        className: cls.className,
        subject: cls.subject,
        teacherUid: cls.teacherUid,
      };
      setEnrollments((prev) => [newEnrollment, ...prev.filter((en) => en.id !== enrollmentId)]);
      setSelectedClassId(cls.id);
      setJoinCodeInput('');
      setStatusNotice(`${cls.className} sınıfına başarıyla katıldınız.`);
      setJoining(false);
      return;
    }

    try {
      const codeSnap = await getDoc(doc(db, 'classCodes', code));
      if (!codeSnap.exists()) {
        setErrorNotice(
          `"${code}" koduna ait bir sınıf bulunamadı. Öğretmeninizden katılım kodunu doğrulayın.`
        );
        setJoining(false);
        return;
      }

      const codeData = codeSnap.data();
      const classId = String(codeData.classId);
      const enrollmentId = `${classId}_${effectiveUid}`;

      const enrollmentPayload = {
        classId,
        joinCode: code,
        studentUid: effectiveUid,
        studentName: sName,
        schoolNumber: schoolNo,
        className: String(codeData.className || ''),
        subject: String(codeData.subject || ''),
        teacherUid: String(codeData.teacherUid || ''),
        joinedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'enrollments', enrollmentId), enrollmentPayload);

      const newEnrollment: Enrollment = {
        id: enrollmentId,
        classId,
        joinCode: code,
        studentUid: effectiveUid,
        studentName: sName,
        schoolNumber: schoolNo,
        className: enrollmentPayload.className,
        subject: enrollmentPayload.subject,
        teacherUid: enrollmentPayload.teacherUid,
      };
      setEnrollments((prev) => [
        newEnrollment,
        ...prev.filter((item) => item.id !== enrollmentId),
      ]);
      setSelectedClassId(classId);
      setJoinCodeInput('');
      setStatusNotice(`${enrollmentPayload.className} sınıfına başarıyla katıldınız.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'enrollments');
    } finally {
      setJoining(false);
    }
  };

  const handleSaveWorksheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !activeLesson || !activeEnrollment) return;
    setSavingWorksheet(true);
    setErrorNotice('');
    setStatusNotice('');
    const subId = `${activeLesson.id}_${effectiveUid}`;
    const cleanedAnswers = activeLesson.worksheetTasks.map((_t, idx) =>
      String(worksheetDraft[idx] || '').slice(0, 500)
    );

    const updatedSub: StudentSubmission = submission
      ? { ...submission, worksheetAnswers: cleanedAnswers, worksheetCompleted: true }
      : {
          id: subId,
          classId: selectedClassId,
          lessonId: activeLesson.id,
          studentUid: effectiveUid,
          studentName: activeEnrollment.studentName,
          schoolNumber: activeEnrollment.schoolNumber,
          teacherUid: activeLesson.teacherUid,
          worksheetAnswers: cleanedAnswers,
          worksheetCompleted: true,
          quizAnswers: [],
          quizScore: 0,
          quizTotal: activeLesson.quizQuestions.length,
          quizCompleted: false,
          eokulGradeSynced: false,
        };

    try {
      if (useLocal) {
        const local = loadLocalDb();
        const existingList = local.submissionsByClass[selectedClassId] || [];
        local.submissionsByClass[selectedClassId] = [
          updatedSub,
          ...existingList.filter((s) => s.id !== subId),
        ];
        local.rosterByClass[selectedClassId] = (local.rosterByClass[selectedClassId] || []).map(
          (r) =>
            r.schoolNumber === activeEnrollment.schoolNumber
              ? { ...r, lastWorksheetDone: true }
              : r
        );
        saveLocalDb(local);
        setSubmission(updatedSub);
      } else {
        if (submission) {
          await updateDoc(
            doc(db, 'classrooms', selectedClassId, 'submissions', subId),
            {
              worksheetAnswers: cleanedAnswers,
              worksheetCompleted: true,
              updatedAt: serverTimestamp(),
            }
          );
        } else {
          await setDoc(doc(db, 'classrooms', selectedClassId, 'submissions', subId), {
            classId: selectedClassId,
            lessonId: activeLesson.id,
            studentUid: effectiveUid,
            studentName: activeEnrollment.studentName,
            schoolNumber: activeEnrollment.schoolNumber,
            teacherUid: activeLesson.teacherUid,
            worksheetAnswers: cleanedAnswers,
            worksheetCompleted: true,
            quizAnswers: [],
            quizScore: 0,
            quizTotal: activeLesson.quizQuestions.length,
            quizCompleted: false,
            eokulGradeSynced: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setSubmission(updatedSub);
      }

      // Call AI evaluator if server is running, otherwise local completion score
      try {
        const evalRes = await fetch('/api/lesson/evaluate-worksheet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topicTitle: activeLesson.title,
            tasks: activeLesson.worksheetTasks,
            studentAnswers: cleanedAnswers,
          }),
        });
        if (evalRes.ok) {
          const feedbackData = await evalRes.json();
          setAiFeedback({
            score: Number(feedbackData.score || 85),
            feedback: String(feedbackData.feedback || 'Çalışmanız öğretmen paneline iletildi.'),
          });
        } else {
          throw new Error('offline');
        }
      } catch {
        const answeredCount = cleanedAnswers.filter((a) => a.trim().length > 5).length;
        const localScore = Math.min(
          100,
          Math.max(60, Math.round((answeredCount / Math.max(activeLesson.worksheetTasks.length, 1)) * 100))
        );
        setAiFeedback({
          score: localScore,
          feedback: 'Yanıtlarınız başarıyla kaydedildi ve öğretmen paneline iletildi.',
        });
      }

      setStatusNotice('Etkinlik çalışma kağıdınız kaydedildi ve öğretmeninize gönderildi.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `classrooms/${selectedClassId}/submissions/${subId}`
      );
    } finally {
      setSavingWorksheet(false);
    }
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !activeEnrollment) return;
    setSavingQuiz(true);
    setErrorNotice('');
    setStatusNotice('');

    const total = activeLesson.quizQuestions.length;
    const answersArray = activeLesson.quizQuestions.map((_q, idx) =>
      quizDraft[idx] !== undefined ? quizDraft[idx] : -1
    );
    let correctCount = 0;
    activeLesson.quizQuestions.forEach((q, idx) => {
      if (answersArray[idx] === q.correctIndex) correctCount += 1;
    });
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const subId = `${activeLesson.id}_${effectiveUid}`;

    const updatedSub: StudentSubmission = submission
      ? {
          ...submission,
          quizAnswers: answersArray,
          quizScore: score,
          quizTotal: total,
          quizCompleted: true,
        }
      : {
          id: subId,
          classId: selectedClassId,
          lessonId: activeLesson.id,
          studentUid: effectiveUid,
          studentName: activeEnrollment.studentName,
          schoolNumber: activeEnrollment.schoolNumber,
          teacherUid: activeLesson.teacherUid,
          worksheetAnswers: [],
          worksheetCompleted: false,
          quizAnswers: answersArray,
          quizScore: score,
          quizTotal: total,
          quizCompleted: true,
          eokulGradeSynced: false,
        };

    try {
      if (useLocal) {
        const local = loadLocalDb();
        const existingList = local.submissionsByClass[selectedClassId] || [];
        local.submissionsByClass[selectedClassId] = [
          updatedSub,
          ...existingList.filter((s) => s.id !== subId),
        ];
        local.rosterByClass[selectedClassId] = (local.rosterByClass[selectedClassId] || []).map(
          (r) =>
            r.schoolNumber === activeEnrollment.schoolNumber
              ? { ...r, lastQuizScore: score }
              : r
        );
        saveLocalDb(local);
        setSubmission(updatedSub);
        setStatusNotice(`Değerlendirme testi tamamlandı. Puanınız: ${score} / 100`);
        setSavingQuiz(false);
        return;
      }

      if (submission) {
        await updateDoc(
          doc(db, 'classrooms', selectedClassId, 'submissions', subId),
          {
            quizAnswers: answersArray,
            quizScore: score,
            quizTotal: total,
            quizCompleted: true,
            updatedAt: serverTimestamp(),
          }
        );
      } else {
        await setDoc(doc(db, 'classrooms', selectedClassId, 'submissions', subId), {
          classId: selectedClassId,
          lessonId: activeLesson.id,
          studentUid: effectiveUid,
          studentName: activeEnrollment.studentName,
          schoolNumber: activeEnrollment.schoolNumber,
          teacherUid: activeLesson.teacherUid,
          worksheetAnswers: [],
          worksheetCompleted: false,
          quizAnswers: answersArray,
          quizScore: score,
          quizTotal: total,
          quizCompleted: true,
          eokulGradeSynced: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setSubmission(updatedSub);
      setStatusNotice(`Değerlendirme testi tamamlandı. Puanınız: ${score} / 100`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `classrooms/${selectedClassId}/submissions/${subId}`
      );
    } finally {
      setSavingQuiz(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          Öğrenci portalı yükleniyor...
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Join Class / Switch Class Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900">
            Öğrenci Çalışma Portalı
          </h2>
          {activeEnrollment ? (
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
              <span>{activeEnrollment.className}</span>
              <span aria-hidden="true">·</span>
              <span>{activeEnrollment.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Okul No: {activeEnrollment.schoolNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeEnrollment.studentName}</span>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Öğretmeninizin paylaştığı sınıf katılım kodunu girerek derslere başlayın.
            </p>
          )}
        </div>

        <form onSubmit={handleJoinClass} className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Sınıf Kodu
            </label>
            <input
              type="text"
              required
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Örn: FEN8A"
              className="w-28 px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Okul No
            </label>
            <input
              type="text"
              required
              value={schoolNoInput}
              onChange={(e) => setSchoolNoInput(e.target.value)}
              placeholder="1042"
              className="w-24 px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Ad Soyad
            </label>
            <input
              type="text"
              required
              value={studentNameInput}
              onChange={(e) => setStudentNameInput(e.target.value)}
              className="w-40 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <button
            type="submit"
            disabled={joining}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 h-[30px]"
          >
            {joining ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogIn className="w-3.5 h-3.5" />
            )}
            Sınıfa Katıl
          </button>
        </form>
      </div>

      {statusNotice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          {statusNotice}
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
          {errorNotice}
        </div>
      )}

      {enrollments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-sky-600 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            Henüz Bir Sınıfa Katılmadınız
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Yukarıdaki alana öğretmeninizin verdiği sınıf kodunu (örneğin{' '}
            <span className="font-mono font-semibold text-slate-700">FEN8A</span>) ve
            okul numaranızı girerek etkinlik çalışma kağıdına, konu videosuna ve değerlendirme
            testine ulaşabilirsiniz.
          </p>
        </div>
      ) : activeLesson ? (
        <div className="space-y-6">
          {/* Lesson Header & Outcomes */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mb-1">
                  <span>{activeLesson.gradeLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.unitName}</span>
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  {activeLesson.title}
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTab('video')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'video'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PlaySquare className="w-3.5 h-3.5" />
                  Konu Videosu
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('etkinlik')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'etkinlik'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Çalışma Kağıdı
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('test')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'test'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Değerlendirme Testi
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              {activeLesson.outcomes.map((out, idx) => (
                <div key={idx} className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <span className="font-mono font-semibold text-sky-700 mr-1.5">
                    {out.code}
                  </span>
                  <span className="font-medium text-slate-900">{out.title}</span>
                </div>
              ))}
            </div>
          </section>

          {activeTab === 'video' && (
            <TopicVideoPlayer
              videoTitle={activeLesson.videoTitle}
              videoSummary={activeLesson.videoSummary}
              videoScenes={activeLesson.videoScenes}
              youtubeVideoId={activeLesson.youtubeVideoId}
              videoSources={activeLesson.videoSources}
              canSearchWebVideo={false}
            />
          )}

          {activeTab === 'etkinlik' && (
            <form
              onSubmit={handleSaveWorksheet}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900">
                    {activeLesson.worksheetTitle}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Yanıtlarınızı aşağıya yazıp öğretmeninize gönderin.
                  </p>
                </div>
                {submission?.worksheetCompleted && (
                  <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Teslim Edildi
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {activeLesson.worksheetTasks.map((task, idx) => (
                  <div
                    key={task.id || idx}
                    className="border border-slate-200 rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-sky-700">
                        Etkinlik {idx + 1} · {task.taskType}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setShowHints((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        {showHints[idx] ? 'İpucunu Gizle' : 'İpucu Göster'}
                      </button>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{task.question}</p>
                    {showHints[idx] && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                        İpucu: {task.hint}
                      </p>
                    )}
                    <textarea
                      rows={3}
                      required
                      value={worksheetDraft[idx] || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setWorksheetDraft((prev) => {
                          const next = [...prev];
                          next[idx] = val;
                          return next;
                        });
                      }}
                      placeholder="Cevabınızı buraya yazın..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                ))}
              </div>

              {aiFeedback && (
                <div className="p-4 bg-sky-50 border border-sky-200 rounded-lg space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
                    <Sparkles className="w-4 h-4 text-sky-700" />
                    Anlık Çalışma Değerlendirmesi · Tahmini Puan: {aiFeedback.score} / 100
                  </div>
                  <p className="text-xs text-sky-900 leading-relaxed">
                    {aiFeedback.feedback}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={savingWorksheet}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
              >
                {savingWorksheet ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Çalışma Kağıdını Gönder
              </button>
            </form>
          )}

          {activeTab === 'test' && (
            <form
              onSubmit={handleSubmitQuiz}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900">
                    {activeLesson.quizTitle}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Her sorudan en doğru seçeneği işaretleyip testi gönderin; puanınız
                    otomatik hesaplanır.
                  </p>
                </div>
                {submission?.quizCompleted && (
                  <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
                    Son Puanınız: {submission.quizScore} / 100
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {activeLesson.quizQuestions.map((q, qIdx) => {
                  const chosen = quizDraft[qIdx];
                  const showResult = Boolean(submission?.quizCompleted);
                  return (
                    <div
                      key={q.id || qIdx}
                      className="border border-slate-200 rounded-lg p-5 space-y-3"
                    >
                      <div className="text-xs font-mono text-sky-700">
                        Soru {qIdx + 1} · {q.outcomeCode}
                      </div>
                      <p className="text-sm font-medium text-slate-900">{q.question}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = chosen === oIdx;
                          const isCorrect = oIdx === q.correctIndex;
                          let cls =
                            'border-slate-200 bg-white text-slate-700 hover:border-slate-300';
                          if (isSelected && !showResult) {
                            cls = 'border-sky-600 bg-sky-50 text-sky-950 font-medium';
                          } else if (showResult && isCorrect) {
                            cls =
                              'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                          } else if (showResult && isSelected && !isCorrect) {
                            cls = 'border-red-300 bg-red-50 text-red-900';
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() =>
                                setQuizDraft((prev) => ({ ...prev, [qIdx]: oIdx }))
                              }
                              className={`text-left px-3.5 py-2.5 text-xs rounded-lg border transition-colors ${cls}`}
                            >
                              {String.fromCharCode(65 + oIdx)}) {opt}
                            </button>
                          );
                        })}
                      </div>
                      {showResult && (
                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-2">
                          Açıklama: {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={savingQuiz}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
              >
                {savingQuiz ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Testi Tamamla ve Gönder
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          Seçili sınıfta henüz aktif bir ders bulunmuyor.
        </div>
      )}
    </div>
  );
};
