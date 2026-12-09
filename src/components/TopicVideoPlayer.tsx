import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Search,
  ExternalLink,
  Film,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { VideoScene, VideoSource } from '../types';
import videoPosterImg from '../assets/images/video_poster_science_1796804702181.jpg';

interface TopicVideoPlayerProps {
  videoTitle: string;
  videoSummary: string;
  videoScenes: VideoScene[];
  youtubeVideoId?: string;
  videoSources?: VideoSource[];
  canSearchWebVideo?: boolean;
  onSearchWebVideo?: () => Promise<void>;
  searchingVideo?: boolean;
}

const SCENE_DURATION_MS = 12000;

export const TopicVideoPlayer: React.FC<TopicVideoPlayerProps> = ({
  videoTitle,
  videoSummary,
  videoScenes,
  youtubeVideoId,
  videoSources = [],
  canSearchWebVideo = false,
  onSearchWebVideo,
  searchingVideo = false,
}) => {
  const [mode, setMode] = useState<'animated' | 'youtube'>(
    youtubeVideoId ? 'youtube' : 'animated'
  );
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [sceneProgress, setSceneProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const lastSpokenSceneRef = useRef<number>(-1);

  const scenes = videoScenes.length > 0 ? videoScenes : [];
  const currentScene = scenes[activeSceneIdx];

  useEffect(() => {
    setActiveSceneIdx(0);
    setSceneProgress(0);
    setIsPlaying(false);
    lastSpokenSceneRef.current = -1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [videoTitle]);

  useEffect(() => {
    if (youtubeVideoId && mode === 'animated' && scenes.length === 0) {
      setMode('youtube');
    }
  }, [youtubeVideoId, mode, scenes.length]);

  useEffect(() => {
    if (!isPlaying || scenes.length === 0 || mode !== 'animated') {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (voiceEnabled && lastSpokenSceneRef.current !== activeSceneIdx && currentScene) {
      lastSpokenSceneRef.current = activeSceneIdx;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(
          `${currentScene.sceneTitle}. ${currentScene.narrationText}`
        );
        utterance.lang = 'tr-TR';
        utterance.rate = 0.98;
        window.speechSynthesis.speak(utterance);
      }
    }

    const startTick = Date.now() - (sceneProgress / 100) * SCENE_DURATION_MS;
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startTick;
      const pct = Math.min(100, (elapsed / SCENE_DURATION_MS) * 100);
      setSceneProgress(pct);

      if (elapsed >= SCENE_DURATION_MS) {
        if (activeSceneIdx < scenes.length - 1) {
          setActiveSceneIdx((prev) => prev + 1);
          setSceneProgress(0);
        } else {
          setIsPlaying(false);
          setSceneProgress(100);
        }
      }
    }, 100);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, activeSceneIdx, scenes.length, voiceEnabled, mode, currentScene, sceneProgress]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const togglePlay = () => {
    if (scenes.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      if (activeSceneIdx === scenes.length - 1 && sceneProgress >= 99) {
        setActiveSceneIdx(0);
        setSceneProgress(0);
      }
      lastSpokenSceneRef.current = -1;
      setIsPlaying(true);
    }
  };

  const selectScene = (idx: number) => {
    setActiveSceneIdx(idx);
    setSceneProgress(0);
    lastSpokenSceneRef.current = -1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const toggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const renderAnimatedStage = (scene: VideoScene) => {
    const type = (scene.visualType || 'diagram').toLowerCase();
    const labels = scene.labels?.slice(0, 4) || [];

    if (type === 'orbit') {
      return (
        <svg viewBox="0 0 640 260" className="w-full h-full max-h-56" aria-hidden="true">
          <defs>
            <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse
            cx="320"
            cy="130"
            rx="220"
            ry="82"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.4"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <circle cx="320" cy="130" r="46" fill="url(#sunGlow)" />
          <circle cx="320" cy="130" r="24" fill="#F59E0B" />
          <g className={isPlaying ? 'animate-pulse' : ''}>
            <circle cx="120" cy="130" r="20" fill="#0284C7" stroke="#BAE6FD" strokeWidth="2" />
            <line x1="108" y1="102" x2="132" y2="158" stroke="#F8FAFC" strokeWidth="2" />
            <circle cx="520" cy="130" r="20" fill="#0284C7" stroke="#BAE6FD" strokeWidth="2" />
            <line x1="508" y1="102" x2="532" y2="158" stroke="#F8FAFC" strokeWidth="2" />
          </g>
          {labels.map((label, i) => {
            const xPositions = [120, 320, 520, 320];
            const yPositions = [212, 224, 212, 34];
            return (
              <text
                key={i}
                x={xPositions[i] ?? 320}
                y={yPositions[i] ?? 220}
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize="12"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {label}
              </text>
            );
          })}
        </svg>
      );
    }

    if (type === 'timeline') {
      return (
        <svg viewBox="0 0 640 260" className="w-full h-full max-h-56" aria-hidden="true">
          <line x1="70" y1="130" x2="570" y2="130" stroke="#38BDF8" strokeWidth="2.5" strokeOpacity="0.65" />
          {labels.map((label, i) => {
            const count = Math.max(labels.length, 2);
            const x = 90 + (i * 460) / Math.max(count - 1, 1);
            const isActive = i === Math.floor((sceneProgress / 100) * count);
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy="130"
                  r={isActive ? 14 : 9}
                  fill={isActive ? '#0EA5E9' : '#1E293B'}
                  stroke="#7DD3FC"
                  strokeWidth="2.5"
                />
                <text
                  x={x}
                  y={i % 2 === 0 ? 92 : 178}
                  textAnchor="middle"
                  fill="#F1F5F9"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl px-4">
        {labels.slice(0, 3).map((label, idx) => (
          <div
            key={idx}
            className="border border-slate-700/80 bg-slate-900/70 rounded-lg p-4 text-left"
          >
            <div className="text-[11px] font-mono text-sky-400 tabular-nums mb-1">
              0{idx + 1}
            </div>
            <div className="text-sm font-medium text-slate-100 leading-snug">
              {label}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 truncate">
            {videoTitle || 'Konu Anlatım Videosu'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
            {videoSummary || 'Ders konusunu özetleyen kısa görsel anlatım ve kaynak videolar.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('animated')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'animated'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Etkileşimli Video
            </button>
            <button
              type="button"
              onClick={() => setMode('youtube')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'youtube'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Web Videosu
            </button>
          </div>

          {canSearchWebVideo && onSearchWebVideo && (
            <button
              type="button"
              onClick={onSearchWebVideo}
              disabled={searchingVideo}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {searchingVideo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              Konu Videosu Ara
            </button>
          )}
        </div>
      </div>

      {mode === 'animated' ? (
        <div className="bg-[#0F172A] text-white">
          <div className="relative min-h-[300px] sm:min-h-[340px] flex flex-col justify-between p-6 overflow-hidden">
            <img
              src={videoPosterImg}
              alt={videoTitle}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-[#0F172A]/60 pointer-events-none" />

            {currentScene ? (
              <>
                <div className="relative z-10 flex items-center justify-between gap-4">
                  <div className="text-xs font-mono text-sky-300 tabular-nums">
                    Sahne {activeSceneIdx + 1} / {scenes.length}
                  </div>
                  {currentScene.formula && (
                    <div className="text-xs font-mono text-amber-300 bg-slate-900/80 border border-slate-700/80 px-3 py-1 rounded">
                      {currentScene.formula}
                    </div>
                  )}
                </div>

                <div className="relative z-10 my-4 flex flex-col items-center justify-center text-center">
                  <h4 className="text-lg sm:text-xl font-semibold text-white mb-4">
                    {currentScene.sceneTitle}
                  </h4>
                  {renderAnimatedStage(currentScene)}
                </div>

                <div className="relative z-10 border-t border-slate-800 pt-4 space-y-2">
                  <p className="text-sm text-slate-100 leading-relaxed max-w-3xl">
                    {currentScene.narrationText}
                  </p>
                  <p className="text-xs text-sky-300 font-medium">
                    Anahtar Çıkarım: {currentScene.keyTakeaway}
                  </p>
                </div>
              </>
            ) : (
              <div className="relative z-10 flex flex-col items-center justify-center py-16 text-center">
                <Film className="w-8 h-8 text-slate-400 mb-3" />
                <p className="text-sm text-slate-300">
                  Bu ders için henüz etkileşimli video sahnesi oluşturulmadı.
                </p>
              </div>
            )}
          </div>

          {scenes.length > 0 && (
            <div className="border-t border-slate-800 bg-slate-950/80 px-5 py-3 space-y-3">
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-150"
                  style={{
                    width: `${
                      ((activeSceneIdx + sceneProgress / 100) / scenes.length) * 100
                    }%`,
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectScene(Math.max(0, activeSceneIdx - 1))}
                    disabled={activeSceneIdx === 0}
                    aria-label="Önceki sahne"
                    className="p-2 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Duraklat
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Oynat (Sesli)
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectScene(Math.min(scenes.length - 1, activeSceneIdx + 1))
                    }
                    disabled={activeSceneIdx >= scenes.length - 1}
                    aria-label="Sonraki sahne"
                    className="p-2 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    aria-label={voiceEnabled ? 'Sesi kapat' : 'Sesi aç'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white transition-colors"
                  >
                    {voiceEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {voiceEnabled ? 'Ses Açık' : 'Sessiz'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {scenes.map((sc, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => selectScene(idx)}
                      className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        idx === activeSceneIdx
                          ? 'bg-sky-600 text-white font-medium'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}. {sc.sceneTitle.replace(/^\d+\.\s*/, '').slice(0, 18)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-5 space-y-4 bg-slate-50">
          {youtubeVideoId ? (
            <div className="aspect-video w-full rounded-lg overflow-hidden border border-slate-200 bg-black">
              <iframe
                title={videoTitle}
                src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}?rel=0`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="border border-slate-200 bg-white rounded-lg p-6 text-center">
              <Sparkles className="w-6 h-6 text-sky-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900">
                Web Eğitim Videosu Henüz Eklenmedi
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {canSearchWebVideo
                  ? 'Yukarıdaki "Konu Videosu Ara" düğmesiyle YouTube ve EBA kaynaklı konu videosunu ekrana getirebilirsiniz.'
                  : 'Öğretmen web videosu eklediğinde burada görüntülenecektir. Etkileşimli Video sekmesinden dersi izleyebilirsiniz.'}
              </p>
            </div>
          )}

          {videoSources.length > 0 && (
            <div className="border-t border-slate-200 pt-4">
              <div className="text-xs font-medium text-slate-500 mb-2">
                Doğrulanmış Eğitim Video ve Kaynak Bağlantıları
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {videoSources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 hover:border-sky-300 hover:text-sky-700 transition-colors"
                  >
                    <span className="truncate font-medium">{src.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
