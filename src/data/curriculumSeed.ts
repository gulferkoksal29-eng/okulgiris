import type {
  LessonOutcome,
  QuizQuestion,
  VideoScene,
  WorksheetTask,
} from '../types';

export interface CurriculumPreset {
  id: string;
  gradeLevel: string;
  subject: string;
  unitName: string;
  topicTitle: string;
  outcomes: LessonOutcome[];
  worksheetTitle: string;
  worksheetTasks: WorksheetTask[];
  videoTitle: string;
  videoSummary: string;
  videoScenes: VideoScene[];
  quizTitle: string;
  quizQuestions: QuizQuestion[];
}

export const STARTER_STUDENTS: { schoolNumber: string; fullName: string }[] = [
  { schoolNumber: '1042', fullName: 'Zeynep Kaya' },
  { schoolNumber: '1058', fullName: 'Emir Yılmaz' },
  { schoolNumber: '1071', fullName: 'Defne Arslan' },
  { schoolNumber: '1084', fullName: 'Kerem Demir' },
  { schoolNumber: '1093', fullName: 'Elif Şahin' },
  { schoolNumber: '1106', fullName: 'Mert Çelik' },
  { schoolNumber: '1119', fullName: 'Ayşe Yıldız' },
  { schoolNumber: '1125', fullName: 'Ege Aydın' },
  { schoolNumber: '1138', fullName: 'Nehir Öztürk' },
  { schoolNumber: '1144', fullName: 'Kaan Koç' },
];

export const CURRICULUM_PRESETS: CurriculumPreset[] = [
  {
    id: 'fen-8-mevsimler',
    gradeLevel: '8. Sınıf',
    subject: 'Fen Bilimleri',
    unitName: '1. Ünite: Mevsimler ve İklim',
    topicTitle: 'Mevsimlerin Oluşumu ve Eksen Eğikliği',
    outcomes: [
      {
        code: 'F.8.1.1.1',
        title: 'Mevsimlerin oluşumuna yönelik tahminlerde bulunur.',
        description:
          "Dünya'nın dönme ekseninin eğik olmasının (23° 27') ve Güneş etrafındaki dolanma hareketinin mevsimleri nasıl oluşturduğunu açıklar.",
        entryPrompt:
          'Günaydın çocuklar! Bugün Dünya’nın 23 derece 27 dakikalık eksen eğikliğinin Ankara’da neden aynı anda yazı yaşarken Sydney’de kışı oluşturduğunu keşfedeceğiz.',
      },
      {
        code: 'F.8.1.1.2',
        title: 'Birim yüzeye düşen ışık enerjisi ile mevsimler arasındaki ilişkiyi kurar.',
        description:
          'Güneş ışınlarının gelme açısı büyüdükçe birim yüzeye düşen enerji miktarının ve sıcaklığın arttığını kavrar.',
        entryPrompt:
          'Etkinlik kağıdımızdaki fener ve açı deneyini inceleyerek gölge boyu–sıcaklık ilişkisini çözeceğiz.',
      },
    ],
    worksheetTitle: 'Etkinlik Çalışma Kağıdı: Eksen Eğikliği ve Işık Açısı',
    worksheetTasks: [
      {
        id: 't1',
        taskType: 'Kavram Analizi',
        question:
          "21 Haziran tarihinde Kuzey Yarım Küre'de yaz yaşanırken Güney Yarım Küre'de kış yaşanmasının temel sebebi nedir?",
        hint: "Dünya'nın Güneş'e olan uzaklığı değil, ekseninin eğim yönünü düşünün.",
        sampleAnswer:
          "Dünya'nın 23° 27' eksen eğikliği nedeniyle 21 Haziran'da Güneş ışınları Kuzey Yarım Küre'ye dik/dike yakın, Güney Yarım Küre'ye eğik açıyla düşer.",
      },
      {
        id: 't2',
        taskType: 'Deney Yorumu',
        question:
          'Bir el fenerini kağıda önce 90° dik, ardından 30° eğik tuttuğunuzda aydınlanan alanın büyüklüğü ve birim alan sıcaklığı nasıl değişir?',
        hint: 'Aynı miktardaki ışığın daha dar ya da daha geniş bir alana yayılmasını karşılaştırın.',
        sampleAnswer:
          'Dik (90°) tutulduğunda ışık dar alana yoğunlaşır ve birim yüzey daha çok ısınır; eğik (30°) tutulduğunda ışık geniş alana dağılır ve ısınma azalır.',
      },
      {
        id: 't3',
        taskType: 'Tarih Eşleştirme',
        question:
          'Dünya genelinde gece ve gündüz sürelerinin eşit olduğu (12 saat gece - 12 saat gündüz) iki ekinoks tarihini yazınız.',
        hint: 'İlkbahar ve sonbahar başlangıç tarihlerini hatırlayın.',
        sampleAnswer: '21 Mart (İlkbahar Ekinoksu) ve 23 Eylül (Sonbahar Ekinoksu).',
      },
      {
        id: 't4',
        taskType: 'Günlük Hayat Bağlantısı',
        question:
          'Öğle saatinde gölge boyunun yıl içinde en kısa olduğu gün Türkiye için hangi tarihtir? Neden?',
        hint: 'Güneş ışınlarının en dik geldiği yaz gündönümünü düşünün.',
        sampleAnswer:
          "21 Haziran'dır; çünkü bu tarihte Kuzey Yarım Küre'ye Güneş ışınları yılın en büyük açısıyla gelir ve gölge boyu en kısa olur.",
      },
    ],
    videoTitle: '60 Saniyede Mevsimlerin Oluşumu',
    videoSummary:
      "Dünya'nın 23° 27' eksen eğikliği ve Güneş etrafındaki yıllık hareketinin yarım kürelerde farklı mevsimleri nasıl oluşturduğunu adım adım özetler.",
    videoScenes: [
      {
        sceneTitle: "1. Dünya'nın 23° 27' Eksen Eğikliği",
        visualType: 'orbit',
        narrationText:
          "Dünya, Güneş etrafında dolanırken dik değil, 23 derece 27 dakikalık bir açıyla eğik durur. Mevsimlerin temel nedeni Güneş'e yakınlaşıp uzaklaşmak değil, bu eksen eğikliğidir.",
        keyTakeaway: "Eksen eğikliği olmasaydı Dünya'da mevsimler oluşmazdı.",
        labels: ['23° 27′ Eğiklik', 'Kuzey Yarım Küre', 'Güney Yarım Küre'],
        formula: 'Eksen Eğikliği = 23° 27′',
      },
      {
        sceneTitle: '2. Güneş Işınlarının Gelme Açısı',
        visualType: 'diagram',
        narrationText:
          'Güneş ışınları bir bölgeye dik geldiğinde dar bir alana yüksek enerji bırakır ve hava ısınır. Eğik geldiğinde ise aynı enerji geniş alana dağılır ve sıcaklık düşer.',
        keyTakeaway: 'Dik açı = Dar alan + Yüksek enerji · Eğik açı = Geniş alan + Düşük enerji.',
        labels: ['Dik Işın (Yaz)', 'Eğik Işın (Kış)', 'Birim Yüzey Enerjisi'],
        formula: 'Açı ↑  ⇒  Birim Enerji ↑  ⇒  Sıcaklık ↑',
      },
      {
        sceneTitle: '3. Gündönümleri ve Ekinokslar',
        visualType: 'timeline',
        narrationText:
          '21 Haziran ve 21 Aralık gündönümü tarihleridir. 21 Mart ve 23 Eylül ise Dünya’nın her yerinde gece ve gündüzün eşitlendiği ekinoks tarihleridir.',
        keyTakeaway: '21 Mart ve 23 Eylül tarihlerinde tüm dünyada 12 saat gündüz, 12 saat gece yaşanır.',
        labels: ['21 Mart Ekinoks', '21 Haziran Yaz', '23 Eylül Ekinoks', '21 Aralık Kış'],
        formula: 'Ekinoks: Gece = Gündüz = 12 Saat',
      },
      {
        sceneTitle: '4. Yarım Kürelerde Zıt Mevsimler',
        visualType: 'comparison',
        narrationText:
          "Aynı anda Kuzey Yarım Küre'de yaz yaşanırken, Güney Yarım Küre'de kış yaşanır. Eksen eğikliği iki yarım küreye zıt açılarla ışık ulaşmasını sağlar.",
        keyTakeaway: 'Kuzey ve Güney yarım kürelerde daima birbirine zıt mevsimler görülür.',
        labels: ['Türkiye: Yaz', 'Avustralya: Kış', 'Gölge Boyu İlişkisi'],
        formula: 'KYK Yaz ⇔ GYK Kış',
      },
    ],
    quizTitle: 'Ders Sonu Kısa Değerlendirme Testi (Mevsimler)',
    quizQuestions: [
      {
        id: 'q1',
        question: 'Mevsimlerin oluşmasının temel nedeni aşağıdakilerden hangisidir?',
        options: [
          "Dünya'nın Güneş'e olan uzaklığının yıl içinde değişmesi",
          "Dünya'nın eksen eğikliği ve Güneş etrafındaki dolanma hareketi",
          "Dünya'nın kendi ekseni etrafında 24 saatte dönmesi",
          "Ay'ın Dünya etrafındaki dolanma hareketi",
        ],
        correctIndex: 1,
        explanation:
          "Mevsimler, Dünya'nın 23° 27' eksen eğikliği ve Güneş etrafındaki yıllık dolanması sonucu ışınların gelme açısının değişmesiyle oluşur.",
        outcomeCode: 'F.8.1.1.1',
      },
      {
        id: 'q2',
        question:
          "21 Aralık tarihinde Türkiye'de (Kuzey Yarım Küre) hangi mevsim başlar?",
        options: ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış'],
        correctIndex: 3,
        explanation:
          "21 Aralık'ta Kuzey Yarım Küre'ye Güneş ışınları en eğik açıyla gelir ve kış mevsimi başlar.",
        outcomeCode: 'F.8.1.1.1',
      },
      {
        id: 'q3',
        question:
          'Güneş ışınlarının birim yüzeye düşen enerji miktarı arttığında aşağıdakilerden hangisi gözlenir?',
        options: [
          'Gölge boyu uzar',
          'Aydınlanan alan büyür',
          'Bölgede sıcaklık artışı görülür',
          'Gece süresi gündüz süresini geçer',
        ],
        correctIndex: 2,
        explanation:
          'Dik açıyla gelen ışınlar dar alana daha fazla enerji aktarır, böylece sıcaklık artar ve gölge boyu kısalır.',
        outcomeCode: 'F.8.1.1.2',
      },
      {
        id: 'q4',
        question:
          'Aşağıdaki tarihlerden hangisinde Dünya genelinde gece ve gündüz süreleri eşittir?',
        options: ['21 Haziran', '21 Aralık', '23 Eylül', '3 Ocak'],
        correctIndex: 2,
        explanation:
          '21 Mart ve 23 Eylül ekinoks tarihleridir ve tüm dünyada 12 saat gece, 12 saat gündüz yaşanır.',
        outcomeCode: 'F.8.1.1.1',
      },
    ],
  },
  {
    id: 'mat-7-oran',
    gradeLevel: '7. Sınıf',
    subject: 'Matematik',
    unitName: '4. Ünite: Oran ve Orantı',
    topicTitle: 'Doğru Orantı ve Günlük Hayat Problemleri',
    outcomes: [
      {
        code: 'M.7.1.4.2',
        title: 'Doğru orantılı iki çokluk arasındaki ilişkiyi belirler.',
        description:
          'İki çokluktan biri artarken diğerinin de aynı oranda arttığı durumlarda orantı sabitini (k = y/x) hesaplar.',
        entryPrompt:
          'Merhaba gençler! Bugün bir tarifteki malzeme miktarını artırırken kullandığımız doğru orantının matematiksel sırrını çözeceğiz.',
      },
      {
        code: 'M.7.1.4.3',
        title: 'Doğru orantı ile ilgili gerçek yaşam problemlerini çözer.',
        description:
          'Harita ölçeği, hız-yol ve birim fiyat problemlerini doğru orantı kurarak çözer.',
        entryPrompt:
          'Çalışma kağıdımızda sınıf haritası ve yakıt tüketimi problemlerini birlikte çözelim.',
      },
    ],
    worksheetTitle: 'Etkinlik Çalışma Kağıdı: Doğru Orantı Atölyesi',
    worksheetTasks: [
      {
        id: 'm1',
        taskType: 'Orantı Sabiti',
        question:
          '3 kg elma 75 TL ise, elmanın kilogram fiyatı (orantı sabiti k) kaç TL’dir? 7 kg elma için kaç TL ödenir?',
        hint: 'Önce 1 kg elmanın fiyatını (75 / 3) bulun.',
        sampleAnswer: 'k = 75 / 3 = 25 TL/kg. 7 kg elma = 7 × 25 = 175 TL.',
      },
      {
        id: 'm2',
        taskType: 'Oran Kurma',
        question:
          'Sabit hızla giden bir araç 2 saatte 180 km yol alıyor. Aynı hızla 5 saatte kaç km yol gider?',
        hint: 'Süre arttıkça alınan yol aynı oranda artar.',
        sampleAnswer: 'Saatlik hız = 90 km. 5 × 90 = 450 km.',
      },
      {
        id: 'm3',
        taskType: 'Karşılaştırma',
        question:
          'Bir musluk 4 dakikada 24 litre su dolduruyor. 90 litre su doldurması için kaç dakika gerekir?',
        hint: 'Dakikada dolan su miktarını bularak 90 litreye bölün.',
        sampleAnswer: 'Dakikada 6 litre dolar. 90 / 6 = 15 dakika.',
      },
      {
        id: 'm4',
        taskType: 'Ölçek Yorumu',
        question:
          '1 / 200.000 ölçekli bir haritada iki şehir arası 4 cm ölçülmüştür. Gerçek uzaklık kaç km’dir?',
        hint: '1 km = 100.000 cm dönüşümünü unutmayın.',
        sampleAnswer: '4 × 200.000 = 800.000 cm = 8 km.',
      },
    ],
    videoTitle: '60 Saniyede Doğru Orantı',
    videoSummary:
      'İki çokluğun aynı oranda artıp azalmasını, orantı sabitini (k) ve çapraz çarpım yöntemini hızlı örneklerle gösterir.',
    videoScenes: [
      {
        sceneTitle: '1. Doğru Orantı Nedir?',
        visualType: 'comparison',
        narrationText:
          'İki çokluktan biri artarken diğeri de aynı katla artıyorsa bu iki çokluk doğru orantılıdır. Örneğin aldığınız defter sayısı iki katına çıkarsa ödeyeceğiniz ücret de iki katına çıkar.',
        keyTakeaway: 'Biri k katına çıkarsa diğeri de k katına çıkar.',
        labels: ['2 Defter = 40 TL', '4 Defter = 80 TL', 'Sabit Oran'],
        formula: 'y / x = k (Orantı Sabiti)',
      },
      {
        sceneTitle: '2. Orantı Sabiti (k) Bulma',
        visualType: 'formula',
        narrationText:
          'Doğru orantılı çoklukların birbirine bölümü daima sabit bir sayı verir. Bu sayıya orantı sabiti k denir ve problemlerin çözüm anahtarıdır.',
        keyTakeaway: 'Birim değeri bulmak orantı sabitini bulmaktır.',
        labels: ['Bölüm Sabittir', 'Birim Değer', 'Tablo Kontrolü'],
        formula: 'k = y₁ / x₁ = y₂ / x₂',
      },
      {
        sceneTitle: '3. İçler - Dışlar Çarpımı',
        visualType: 'diagram',
        narrationText:
          'İki oranı eşitlediğimizde çapraz çarpımlar birbirine eşittir. Bilinmeyeni bulmak için bilinen çaprazları çarpıp diğer sayıya böleriz.',
        keyTakeaway: 'a / b = c / d ise a · d = b · c olur.',
        labels: ['Çapraz Çarpım', 'Denklem Kurma', 'Hızlı Çözüm'],
        formula: 'a · d = b · c',
      },
    ],
    quizTitle: 'Ders Sonu Değerlendirme Testi (Doğru Orantı)',
    quizQuestions: [
      {
        id: 'mq1',
        question: '5 defter 120 TL ise 8 defter kaç TL’dir?',
        options: ['160 TL', '180 TL', '192 TL', '210 TL'],
        correctIndex: 2,
        explanation: '1 defter = 120 / 5 = 24 TL. 8 defter = 8 × 24 = 192 TL.',
        outcomeCode: 'M.7.1.4.3',
      },
      {
        id: 'mq2',
        question: 'x ile y doğru orantılıdır. x = 4 iken y = 28 ise orantı sabiti (y/x) kaçtır?',
        options: ['4', '7', '14', '24'],
        correctIndex: 1,
        explanation: 'k = y / x = 28 / 4 = 7.',
        outcomeCode: 'M.7.1.4.2',
      },
      {
        id: 'mq3',
        question: 'Bir yazıcı 3 dakikada 45 sayfa basıyor. 120 sayfayı kaç dakikada basar?',
        options: ['6 dakika', '8 dakika', '9 dakika', '10 dakika'],
        correctIndex: 1,
        explanation: 'Dakikada 15 sayfa basar. 120 / 15 = 8 dakika.',
        outcomeCode: 'M.7.1.4.3',
      },
    ],
  },
];
