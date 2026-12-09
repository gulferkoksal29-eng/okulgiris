/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Database,
  LogIn,
  LogOut,
  Loader2,
  UserCheck,
  HardDrive,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  isStandaloneFileProtocol,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type { PreferredRole } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TeacherWorkspace } from './components/TeacherWorkspace';
import { StudentWorkspace } from './components/StudentWorkspace';
import heroDeskImg from './assets/images/hero_classroom_desk_1796804701596.jpg';

type PortalMode = 'teacher' | 'student';
type TeacherTab =
  | 'kazanimlar'
  | 'yoklama'
  | 'etkinlik'
  | 'video'
  | 'degerlendirme'
  | 'eokul';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [localMode, setLocalMode] = useState<boolean>(isStandaloneFileProtocol);
  const [portalMode, setPortalMode] = useState<PortalMode>('teacher');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('kazanimlar');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!auth || isStandaloneFileProtocol) {
      setAuthReady(true);
      return;
    }

    const fallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 2500);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      window.clearTimeout(fallbackTimer);
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setLocalMode(false);
      }

      if (currentUser && currentUser.emailVerified && db) {
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Kullanıcı').slice(0, 120),
              preferredRole: 'teacher' as PreferredRole,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const pref = snap.data()?.preferredRole;
            if (pref === 'student' || pref === 'teacher') {
              setPortalMode(pref);
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
        }
      }
    });

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  const handleLogin = async (preferred?: PortalMode) => {
    setAuthError('');
    setSigningIn(true);
    try {
      if (preferred) setPortalMode(preferred);
      await signInWithGoogle();
      setLocalMode(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('unauthorized-domain') ||
        msg.includes('operation-not-supported') ||
        msg.includes('AUTH_UNAVAILABLE_IN_LOCAL_HTML')
      ) {
        setLocalMode(true);
        setAuthError(
          'Bu alan adı statik HTML olarak çalıştırıldığı için Yerel HTML Modu otomatik etkinleştirildi.'
        );
      } else {
        setAuthError(
          msg || 'Google ile giriş yapılırken bir sorun oluştu.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const enterLocalMode = (preferred: PortalMode = 'teacher') => {
    setAuthError('');
    setPortalMode(preferred);
    setLocalMode(true);
  };

  const handleLogout = async () => {
    if (user) {
      await signOutUser();
    }
    setLocalMode(false);
  };

  const isSessionActive = Boolean(user || localMode);

  const handleNavClick = (
    target: 'overview' | 'teacher' | 'student' | 'eokul'
  ) => {
    if (!isSessionActive) {
      if (target === 'student') {
        enterLocalMode('student');
      } else if (target === 'teacher' || target === 'eokul') {
        enterLocalMode('teacher');
        if (target === 'eokul') setTeacherTab('eokul');
      } else {
        document.getElementById('ders-akisi')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    if (target === 'student') {
      setPortalMode('student');
    } else if (target === 'eokul') {
      setPortalMode('teacher');
      setTeacherTab('eokul');
    } else {
      setPortalMode('teacher');
      setTeacherTab('kazanimlar');
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F172A]">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text element wordmark */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('overview');
              }}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
            >
              Sınıf Asistanı
            </a>

            {/* Zone 2: 4 concise single-line nav links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Ders Akışı
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('teacher')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Öğretmen Paneli
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('student')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Öğrenci Portalı
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('eokul')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                e-Okul Kayıtları
              </button>
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="flex items-center shrink-0">
              {isSessionActive ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Çıkış Yap
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleLogin('teacher')}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {signingIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5" />
                  )}
                  Google ile Giriş
                </button>
              )}
            </div>
          </div>
        </header>

        {!authReady ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="flex items-center gap-2.5 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              Oturum hazırlanıyor...
            </div>
          </div>
        ) : !isSessionActive ? (
          <main id="top" className="flex-1">
            {/* Hero Split Section */}
            <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-6">
                  <div className="text-xs font-medium text-sky-700 flex items-center gap-2">
                    <span>MEB Müfredatı</span>
                    <span aria-hidden="true">·</span>
                    <span>Sınıf İçi Ders Yönetimi</span>
                    <span aria-hidden="true">·</span>
                    <span>Otomatik e-Okul Aktarımı</span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
                    Sınıfa girdiğiniz anda tüm ders akışı hazır
                  </h1>

                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    Ders planı kazanımlarını ekrana getirin, saniyeler içinde öğrenci
                    yoklaması alın, konuyla ilgili kısa video ve etkinlik çalışma kağıdı
                    sunun, ders sonu değerlendirme testiyle tüm kayıtları otomatik
                    olarak e-Okul sistemine işleyin.
                  </p>

                  {authError && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                      {authError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleLogin('teacher')}
                      disabled={signingIn}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0284C7] rounded-lg hover:bg-[#0369A1] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <UserCheck className="w-4 h-4" />
                      Öğretmen Olarak Başla
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLogin('student')}
                      disabled={signingIn}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <GraduationCap className="w-4 h-4" />
                      Öğrenci Girişi
                    </button>
                    <button
                      type="button"
                      onClick={() => enterLocalMode('teacher')}
                      className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      <HardDrive className="w-4 h-4" />
                      HTML Yerel Modda Aç
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 relative min-h-[280px]">
                  <img
                    src={heroDeskImg}
                    alt="Modern öğretmen masası ve ders planı ekranı"
                    referrerPolicy="no-referrer"
                    className="w-full lg:h-full object-cover"
                  />
                </div>
              </div>

              {/* 4-Column Workflow Strip Below Hero */}
              <div
                id="ders-akisi"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6"
              >
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">01</span>
                    <BookOpen className="w-4 h-4 text-sky-600" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Ders Planı ve Kazanımlar
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sınıfa girdiğiniz anda o dersin MEB kazanım kodları, giriş yönergesi
                    ve ünite hedefleri karşınıza gelir.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">02</span>
                    <ClipboardCheck className="w-4 h-4 text-sky-600" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Hızlı Yoklama ve e-Okul
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Tek dokunuşla Var, Yok, Geç veya İzinli işaretleyin; yoklama fişi
                    otomatik olarak e-Okul kaydına işlensin.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">03</span>
                    <GraduationCap className="w-4 h-4 text-sky-600" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Kısa Video ve Çalışma Kağıdı
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Konuyu özetleyen sesli animasyonlu kısa video ve etkileşimli çalışma
                    kağıdını hem tahtada hem öğrenci ekranında açın.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">04</span>
                    <Database className="w-4 h-4 text-sky-600" />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Değerlendirme ve Öğrenci Portalı
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Öğrenciler sınıf koduyla giriş yapıp test çözer; puanlar anında
                    değerlendirilir ve e-Okul listesine aktarılır.
                  </p>
                </div>
              </div>
            </section>
          </main>
        ) : (
          <div className="flex-1">
            {/* Workspace Role Switcher Toolbar (below header per Top Bar Contract) */}
            <div className="bg-white border-b border-slate-200 no-print">
              <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-slate-600 flex items-center gap-2">
                  <span className="font-medium text-slate-900">
                    {user ? user.displayName || user.email : 'HTML Yerel Mod (Tarayıcı Hafızası)'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {portalMode === 'teacher'
                      ? 'Öğretmen Sınıf Asistanı'
                      : 'Öğrenci Çalışma Ekranı'}
                  </span>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPortalMode('teacher')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      portalMode === 'teacher'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Öğretmen Paneli
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalMode('student')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      portalMode === 'student'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Öğrenci Portalı
                  </button>
                </div>
              </div>
            </div>

            {portalMode === 'teacher' ? (
              <TeacherWorkspace
                user={user}
                isLocalMode={!user}
                activeTabOverride={teacherTab}
                onSyncTab={setTeacherTab}
              />
            ) : (
              <StudentWorkspace user={user} isLocalMode={!user} />
            )}
          </div>
        )}

        <footer className="border-t border-slate-200 bg-white mt-auto no-print">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>Sınıf Asistanı · Ders Planı, Yoklama, Etkinlik ve e-Okul Yönetimi</span>
            <span>MEB Müfredat Uyumlu Öğretmen &amp; Öğrenci Çalışma Platformu</span>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
