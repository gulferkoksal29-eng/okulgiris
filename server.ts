import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY ortam değişkeni tanımlı değil.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractYoutubeId(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').slice(0, 16);
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return v.slice(0, 16);
      if (u.pathname.startsWith('/embed/')) {
        return u.pathname.replace('/embed/', '').slice(0, 16);
      }
      if (u.pathname.startsWith('/shorts/')) {
        return u.pathname.replace('/shorts/', '').slice(0, 16);
      }
    }
  } catch {
    // ignore malformed URL
  }
  return '';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Generate complete MEB-aligned lesson package: outcomes, worksheet, video script, and end-of-lesson quiz
  app.post('/api/lesson/generate-package', async (req, res) => {
    try {
      const { gradeLevel, subject, unitName, topicTitle, durationMinutes } = req.body ?? {};
      if (!gradeLevel || !subject || !topicTitle) {
        res.status(400).json({ error: 'Sınıf düzeyi, ders adı ve konu başlığı gereklidir.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `Sen deneyimli bir Türk öğretmen ve MEB müfredat uzmanısın.
Aşağıdaki ders bilgileri için sınıfa girildiği anda kullanılacak eksiksiz, sade, pedagojik olarak güçlü Türkçe ders paketi oluştur:
- Sınıf Düzeyi: ${String(gradeLevel).slice(0, 40)}
- Ders: ${String(subject).slice(0, 80)}
- Ünite: ${String(unitName || topicTitle).slice(0, 120)}
- Konu: ${String(topicTitle).slice(0, 150)}
- Ders Süresi: ${Number(durationMinutes) || 40} dakika

Üreteceğin içerik 4 bölümden oluşmalı:
1. outcomes: 2-3 adet MEB kazanımı (gerçekçi kazanım kodu örn. F.8.1.1.1, başlık, açıklama ve öğretmenin sınıfa girerken söyleyeceği 1 cümlelik giriş yönergesi).
2. worksheetTitle ve worksheetTasks: Öğrencilerin ders içinde çözebileceği 4 adet etkinlik çalışma kağıdı görevi (açık uçlu, boşluk doldurma veya analiz sorusu, ipucu ve beklenen örnek cevap).
3. videoTitle, videoSummary ve videoScenes: Konuyu 60 saniyede özetleyen 4 sahnelik görsel anlatım senaryosu. Her sahne için visualType ('diagram' | 'orbit' | 'comparison' | 'timeline' | 'formula'), başlık, sesli anlatım metni (2-3 kısa cümle), anahtar kavram etiketleri (en fazla 3 adet) ve varsa kısa formül/kural yaz.
4. quizTitle ve quizQuestions: Dersin son 5 dakikasında uygulanacak 4 adet çoktan seçmeli kısa değerlendirme sorusu (4 şıklı, doğru şık indeksi 0-3, kısa çözüm açıklaması ve ilgili kazanım kodu).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Yanıtı yalnızca belirtilen JSON şemasında ve kusursuz Türkçe ile ver. Alanları kısa, net ve sınıf içi uygulamaya uygun tut.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              outcomes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    entryPrompt: { type: Type.STRING },
                  },
                  required: ['code', 'title', 'description', 'entryPrompt'],
                },
              },
              worksheetTitle: { type: Type.STRING },
              worksheetTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    taskType: { type: Type.STRING },
                    question: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    sampleAnswer: { type: Type.STRING },
                  },
                  required: ['id', 'taskType', 'question', 'hint', 'sampleAnswer'],
                },
              },
              videoTitle: { type: Type.STRING },
              videoSummary: { type: Type.STRING },
              videoScenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sceneTitle: { type: Type.STRING },
                    visualType: { type: Type.STRING },
                    narrationText: { type: Type.STRING },
                    keyTakeaway: { type: Type.STRING },
                    labels: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    formula: { type: Type.STRING },
                  },
                  required: ['sceneTitle', 'visualType', 'narrationText', 'keyTakeaway', 'labels', 'formula'],
                },
              },
              quizTitle: { type: Type.STRING },
              quizQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    outcomeCode: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'options', 'correctIndex', 'explanation', 'outcomeCode'],
                },
              },
            },
            required: [
              'outcomes',
              'worksheetTitle',
              'worksheetTasks',
              'videoTitle',
              'videoSummary',
              'videoScenes',
              'quizTitle',
              'quizQuestions',
            ],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/lesson/generate-package:', error);
      const message = error instanceof Error ? error.message : 'Ders paketi oluşturulurken hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  // 2. Grounded topic video lookup using Google Search Grounding
  app.post('/api/lesson/topic-video', async (req, res) => {
    try {
      const { gradeLevel, subject, topicTitle } = req.body ?? {};
      if (!topicTitle) {
        res.status(400).json({ error: 'Konu başlığı gereklidir.' });
        return;
      }

      const ai = getAiClient();
      const query = `${String(gradeLevel || '').slice(0, 30)} ${String(subject || '').slice(0, 60)} "${String(topicTitle).slice(0, 120)}" kısa konu anlatımı eğitim videosu youtube eba`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${query} için öğrencilere sınıfta izletilebilecek en uygun kısa Türkçe eğitim videolarını ve özet açıklamasını bul.`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      let youtubeVideoId = '';

      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (uri && title) {
          sources.push({ title: String(title).slice(0, 140), uri: String(uri).slice(0, 300) });
          if (!youtubeVideoId) {
            const extracted = extractYoutubeId(uri);
            if (extracted) {
              youtubeVideoId = extracted;
            }
          }
        }
      }

      res.json({
        summary: (response.text ?? '').slice(0, 600),
        youtubeVideoId,
        sources: sources.slice(0, 5),
      });
    } catch (error) {
      console.error('Error in /api/lesson/topic-video:', error);
      const message = error instanceof Error ? error.message : 'Konu videosu aranırken hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  // 3. AI-assisted student worksheet evaluation feedback
  app.post('/api/lesson/evaluate-worksheet', async (req, res) => {
    try {
      const { topicTitle, tasks, studentAnswers } = req.body ?? {};
      if (!topicTitle || !Array.isArray(tasks) || !Array.isArray(studentAnswers)) {
        res.status(400).json({ error: 'Konu, görevler ve öğrenci cevapları gereklidir.' });
        return;
      }

      const ai = getAiClient();
      const pairs = tasks.slice(0, 6).map((t: { question?: string; sampleAnswer?: string }, idx: number) => ({
        soru: String(t?.question ?? '').slice(0, 200),
        beklenen: String(t?.sampleAnswer ?? '').slice(0, 200),
        ogrenciCevabi: String(studentAnswers[idx] ?? '').slice(0, 300),
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Konu: ${String(topicTitle).slice(0, 120)}\nAşağıdaki öğrenci çalışma kağıdı yanıtlarını değerlendir, 0-100 arası puan ve 2 cümlelik yapıcı Türkçe geri bildirim ver:\n${JSON.stringify(pairs)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              feedback: { type: Type.STRING },
            },
            required: ['score', 'feedback'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"score":80,"feedback":"Çalışmanız kaydedildi."}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/lesson/evaluate-worksheet:', error);
      const message = error instanceof Error ? error.message : 'Çalışma kağıdı değerlendirilemedi.';
      res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
