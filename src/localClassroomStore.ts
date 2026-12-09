import { CURRICULUM_PRESETS, STARTER_STUDENTS } from './data/curriculumSeed';
import type {
  Classroom,
  EokulLog,
  LessonSession,
  RosterStudent,
  StudentSubmission,
} from './types';

const STORAGE_KEY = 'sinif_asistani_local_db_v1';

export interface LocalDbState {
  classrooms: Classroom[];
  rosterByClass: Record<string, RosterStudent[]>;
  lessonsByClass: Record<string, LessonSession[]>;
  submissionsByClass: Record<string, StudentSubmission[]>;
  logsByClass: Record<string, EokulLog[]>;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadLocalDb(): LocalDbState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDbState;
      if (parsed && Array.isArray(parsed.classrooms)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted localStorage
  }

  // Seed a ready-to-use default classroom for instant standalone HTML usage
  const classId = 'cls_yerel_8a';
  const lessonId = 'les_yerel_1';
  const preset = CURRICULUM_PRESETS[0];

  const classroom: Classroom = {
    id: classId,
    teacherUid: 'local_teacher',
    teacherName: 'Öğretmen (Yerel Mod)',
    schoolName: 'Atatürk Ortaokulu',
    className: '8-A Sınıfı',
    gradeLevel: preset.gradeLevel,
    subject: preset.subject,
    joinCode: 'FEN8A',
    autoSyncEokul: true,
  };

  const roster: RosterStudent[] = STARTER_STUDENTS.map((st, idx) => ({
    studentId: `st_${st.schoolNumber}_${idx}`,
    classId,
    teacherUid: 'local_teacher',
    schoolNumber: st.schoolNumber,
    fullName: st.fullName,
    attendanceStatus: 'present',
    lastQuizScore: 0,
    lastWorksheetDone: false,
    eokulSyncStatus: 'synced',
  }));

  const lesson: LessonSession = {
    id: lessonId,
    classId,
    teacherUid: 'local_teacher',
    title: preset.topicTitle,
    unitName: preset.unitName,
    gradeLevel: preset.gradeLevel,
    subject: preset.subject,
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
    attendancePresentCount: roster.length,
    attendanceAbsentCount: 0,
    attendanceLateCount: 0,
  };

  const initialLog: EokulLog = {
    id: 'log_init_1',
    classId,
    lessonId,
    teacherUid: 'local_teacher',
    recordType: 'kazanim_defter',
    summary: `8-A Sınıfı · ${preset.topicTitle} kazanımları e-Okul Ders Defterine işlendi.`,
    affectedCount: roster.length,
    status: 'synced',
    eokulRefCode: 'EOK-KAZ-104201',
    syncedAtText: new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };

  const seeded: LocalDbState = {
    classrooms: [classroom],
    rosterByClass: { [classId]: roster },
    lessonsByClass: { [classId]: [lesson] },
    submissionsByClass: { [classId]: [] },
    logsByClass: { [classId]: [initialLog] },
  };
  saveLocalDb(seeded);
  return seeded;
}

export function saveLocalDb(state: LocalDbState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function buildOfflineLessonPackage(params: {
  gradeLevel: string;
  subject: string;
  unitName: string;
  topicTitle: string;
}) {
  const matched = CURRICULUM_PRESETS.find(
    (p) =>
      p.topicTitle.toLowerCase() === params.topicTitle.toLowerCase() ||
      (p.subject.toLowerCase() === params.subject.toLowerCase() &&
        p.gradeLevel.toLowerCase() === params.gradeLevel.toLowerCase())
  );
  if (matched && matched.topicTitle.toLowerCase() === params.topicTitle.toLowerCase()) {
    return matched;
  }

  const codePrefix = params.subject.slice(0, 1).toUpperCase() || 'D';
  const gradeNum = params.gradeLevel.replace(/\D/g, '') || '8';
  const code1 = `${codePrefix}.${gradeNum}.1.1`;
  const code2 = `${codePrefix}.${gradeNum}.1.2`;

  return {
    outcomes: [
      {
        code: code1,
        title: `${params.topicTitle} temel kavramlarını ve ilkelerini açıklar.`,
        description: `${params.gradeLevel} ${params.subject} dersi kapsamında "${params.topicTitle}" konusunun temel kavramlarını günlük yaşam örnekleriyle ilişkilendirir.`,
        entryPrompt: `Merhaba çocuklar! Bugün ${params.unitName} içinde "${params.topicTitle}" konusunu birlikte keşfedeceğiz.`,
      },
      {
        code: code2,
        title: `${params.topicTitle} ile ilgili problem ve etkinlikleri çözer.`,
        description: `Öğrenilen kavramları çalışma kağıdı ve kısa değerlendirme soruları üzerinde uygular.`,
        entryPrompt:
          'Konu videomuzu izledikten sonra çalışma kağıdındaki etkinlikleri tamamlayacağız.',
      },
    ],
    worksheetTitle: `Etkinlik Çalışma Kağıdı: ${params.topicTitle}`,
    worksheetTasks: [
      {
        id: 'off_t1',
        taskType: 'Kavram Açıklama',
        question: `${params.topicTitle} konusunun temel kavramını kendi cümlelerinizle 2-3 cümlede açıklayınız.`,
        hint: 'Konu videosundaki anahtar kelimeleri kullanabilirsiniz.',
        sampleAnswer: `${params.topicTitle}, ${params.subject} dersinin temel konularından biridir ve günlük olayları açıklamamıza yardımcı olur.`,
      },
      {
        id: 'off_t2',
        taskType: 'Günlük Hayat Örneği',
        question: `${params.topicTitle} ile ilgili günlük yaşamdan gözlemlediğiniz bir örnek yazınız.`,
        hint: 'Evde, okulda veya doğada karşılaştığınız bir durumu düşünün.',
        sampleAnswer: 'Günlük yaşamda gözlemlenen somut örnekler kavramın anlaşılmasını kolaylaştırır.',
      },
      {
        id: 'off_t3',
        taskType: 'Neden - Sonuç',
        question: `${params.topicTitle} konusunda gerçekleşen değişimlerin temel sebebi nedir?`,
        hint: 'Ders kazanımındaki temel etkeni belirtin.',
        sampleAnswer: 'Temel etkenlerin birlikte çalışması sonucu beklenen olay gerçekleşir.',
      },
    ],
    videoTitle: `60 Saniyede ${params.topicTitle}`,
    videoSummary: `${params.gradeLevel} ${params.subject} dersi "${params.topicTitle}" konusunun özet görsel anlatımı.`,
    videoScenes: [
      {
        sceneTitle: `1. ${params.topicTitle} Giriş`,
        visualType: 'diagram',
        narrationText: `${params.gradeLevel} ${params.subject} dersimizin bu bölümünde ${params.topicTitle} konusunun temel mantığını inceliyoruz.`,
        keyTakeaway: `${params.topicTitle} konusunun temel tanımı ve kapsamı.`,
        labels: [params.gradeLevel, params.subject, params.topicTitle],
        formula: code1,
      },
      {
        sceneTitle: '2. Temel İlişkiler ve Uygulama',
        visualType: 'comparison',
        narrationText:
          'Kavramlar arasındaki neden-sonuç ilişkisi günlük hayattaki örneklerle kolayca anlaşılır.',
        keyTakeaway: 'Neden ve sonuç ilişkisini kurmak soruları çözmeyi kolaylaştırır.',
        labels: ['Temel Etken', 'Gözlenen Sonuç', 'Günlük Örnek'],
        formula: code2,
      },
      {
        sceneTitle: '3. Ders Özeti',
        visualType: 'timeline',
        narrationText:
          'Kazanımlarımızı tekrar ettik. Şimdi etkinlik çalışma kağıdını ve ders sonu kısa değerlendirme testini çözebilirsiniz.',
        keyTakeaway: 'Etkinlik ve kısa test ile öğrenilenler pekiştirilir.',
        labels: ['Kazanım', 'Etkinlik', 'Değerlendirme'],
        formula: 'Başarı = Tekrar + Uygulama',
      },
    ],
    quizTitle: `Ders Sonu Değerlendirme Testi (${params.topicTitle})`,
    quizQuestions: [
      {
        id: 'off_q1',
        question: `"${params.topicTitle}" konusu hangi ünite kapsamında işlenmektedir?`,
        options: [
          params.unitName,
          'Genel Tekrar Ünitesi',
          'Laboratuvar Güvenliği',
          'Serbest Etkinlik',
        ],
        correctIndex: 0,
        explanation: `Bu ders ${params.unitName} kapsamında işlenmektedir.`,
        outcomeCode: code1,
      },
      {
        id: 'off_q2',
        question: `${params.topicTitle} konusunu pekiştirmek için en etkili adım hangisidir?`,
        options: [
          'Konuyu hiç tekrar etmemek',
          'Kazanım etkinliklerini ve çalışma kağıdını çözmek',
          'Sadece başlığı okumak',
          'Örnekleri atlamak',
        ],
        correctIndex: 1,
        explanation: 'Etkinlik ve uygulama soruları kavramların kalıcı öğrenilmesini sağlar.',
        outcomeCode: code2,
      },
    ],
  };
}
