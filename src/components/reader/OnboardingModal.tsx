import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Globe,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { BrandLogoImg } from '../ui/Primitives';
import { LocationCascadeForm } from './LocationPicker';
import type {
  AppLanguage,
  LocationDirectory,
  NotificationPrefs,
  SelectedLocation,
} from './readerPhase2';

const TOTAL_STEPS = 5;

const NOTIF_ITEMS: Array<{
  key: keyof NotificationPrefs;
  titleTe: string;
  descTe: string;
}> = [
  {
    key: 'breaking',
    titleTe: 'బ్రేకింగ్ న్యూస్ అలర్ట్స్',
    descTe: 'ముఖ్యమైన తక్షణ వార్తలు వెలువడిన వెంటనే సమాచారం.',
  },
  {
    key: 'local',
    titleTe: 'స్థానిక వార్తలు',
    descTe: 'మీరు ఎంచుకున్న జిల్లా, మండలం మరియు గ్రామ వార్తలు.',
  },
  {
    key: 'topStories',
    titleTe: 'ప్రధాన కథనాలు',
    descTe: 'రోజువారీ ముఖ్యమైన రాజకీయ, రాష్ట్ర, జాతీయ అప్‌డేట్లు.',
  },
  {
    key: 'jobsEducation',
    titleTe: 'ఉద్యోగాలు & విద్య',
    descTe: 'నోటిఫికేషన్లు, పరీక్షల ఫలితాలు మరియు విద్యా వార్తలు.',
  },
];

export function OnboardingModal({
  open,
  dark,
  directory,
  directoryLoading,
  initialLanguage,
  initialLocation,
  initialNotifications,
  signedInEmail,
  signingIn,
  authError,
  onSignInGoogle,
  onComplete,
}: {
  open: boolean;
  dark: boolean;
  directory: LocationDirectory;
  directoryLoading: boolean;
  initialLanguage: AppLanguage;
  initialLocation: SelectedLocation;
  initialNotifications: NotificationPrefs;
  signedInEmail: string | null;
  signingIn: boolean;
  authError: string | null;
  onSignInGoogle: () => Promise<void>;
  onComplete: (result: {
    language: AppLanguage;
    location: SelectedLocation;
    notifications: NotificationPrefs;
  }) => void;
}) {
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState<AppLanguage>(initialLanguage);
  const [location, setLocation] = useState<SelectedLocation>(initialLocation);
  const [notifications, setNotifications] = useState<NotificationPrefs>(initialNotifications);

  useEffect(() => {
    if (open) {
      setStep(0);
      setLanguage(initialLanguage);
      setLocation(initialLocation);
      setNotifications(initialNotifications);
    }
  }, [open, initialLanguage, initialLocation, initialNotifications]);

  if (!open) return null;

  const finish = () => {
    setStep(0);
    onComplete({ language, location, notifications });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AADHYA NEWS Onboarding"
      className={`fixed inset-0 z-[55] flex items-center justify-center sm:p-6 ${
        dark ? 'bg-[#07101A]/95' : 'bg-[#F5F5F3]/95'
      }`}
    >
      <div
        className={`w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[480px] flex flex-col sm:rounded-lg sm:border overflow-hidden shadow-xl ${
          dark
            ? 'bg-[#0D1B2A] sm:border-[#23384F] text-slate-100'
            : 'bg-white sm:border-neutral-200 text-[#111315]'
        }`}
      >
        {/* Top progress bar */}
        <div className={`h-1 w-full ${dark ? 'bg-[#132436]' : 'bg-neutral-200'}`}>
          <div
            className={`h-full bg-[#C8102E] transition-all duration-300 ${
              ['w-1/5', 'w-2/5', 'w-3/5', 'w-4/5', 'w-full'][step] || 'w-1/5'
            }`}
          />
        </div>

        {/* Step header */}
        <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0">
          <span
            className={`text-[11px] font-bold tracking-wider uppercase tabular-nums ${
              dark ? 'text-slate-400' : 'text-neutral-500'
            }`}
          >
            {step + 1} / {TOTAL_STEPS}
          </span>
          <button
            type="button"
            onClick={finish}
            className="text-xs font-semibold text-[#C8102E] hover:underline font-telugu"
          >
            దాటవేయి (Skip)
          </button>
        </div>

        {/* Step body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {step === 0 && (
            <div className="py-6 flex flex-col items-center text-center space-y-5">
              <div className="p-1 rounded-lg bg-[#0D1B2A] ring-2 ring-[#C8102E]/40">
                <BrandLogoImg className="w-28 h-28" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-extrabold tracking-[0.2em] text-[#C8102E] uppercase">
                  AADHYA NEWS
                </p>
                <h1 className="text-2xl font-bold font-telugu">ఆధ్య న్యూస్‌కు స్వాగతం</h1>
                <p
                  className={`text-sm leading-relaxed max-w-sm mx-auto font-telugu ${
                    dark ? 'text-slate-300' : 'text-neutral-600'
                  }`}
                >
                  తెలంగాణ మరియు ఆంధ్రప్రదేశ్‌లోని తాజా వార్తలు, 60 పదాల సంక్షిప్త కథనాలు మరియు మీ మండలం, గ్రామ స్థాయి స్థానిక సమాచారం ఒక్క స్వైప్‌లో.
                </p>
              </div>
              <div
                className={`w-full grid grid-cols-3 gap-2 pt-2 text-center text-[11px] font-telugu ${
                  dark ? 'text-slate-300' : 'text-neutral-700'
                }`}
              >
                <div
                  className={`p-2.5 rounded-[4px] border ${
                    dark ? 'bg-[#132436] border-[#23384F]' : 'bg-neutral-50 border-neutral-200'
                  }`}
                >
                  <p className="font-bold text-[#C8102E]">స్వైప్ & ఫీడ్</p>
                  <p className="mt-0.5 opacity-80">వేగవంతమైన వార్తలు</p>
                </div>
                <div
                  className={`p-2.5 rounded-[4px] border ${
                    dark ? 'bg-[#132436] border-[#23384F]' : 'bg-neutral-50 border-neutral-200'
                  }`}
                >
                  <p className="font-bold text-[#C8102E]">మీ ప్రాంతం</p>
                  <p className="mt-0.5 opacity-80">గ్రామం వరకు కవరేజ్</p>
                </div>
                <div
                  className={`p-2.5 rounded-[4px] border ${
                    dark ? 'bg-[#132436] border-[#23384F]' : 'bg-neutral-50 border-neutral-200'
                  }`}
                >
                  <p className="font-bold text-[#C8102E]">తెలుగు ఆడియో</p>
                  <p className="mt-0.5 opacity-80">వార్తలు వినండి</p>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-10 h-10 rounded-[6px] flex items-center justify-center ${
                    dark ? 'bg-[#3A1219]' : 'bg-[#FDECEF]'
                  }`}
                >
                  <Globe className="w-5 h-5 text-[#C8102E]" />
                </span>
                <div>
                  <h2 className="text-lg font-bold font-telugu">భాషను ఎంచుకోండి</h2>
                  <p className={`text-xs ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
                    Choose your preferred reading language
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: 'te',
                      title: 'తెలుగు (ప్రాథమికం)',
                      sub: 'Telugu — Primary news & interface language',
                    },
                    {
                      id: 'en',
                      title: 'English labels + తెలుగు వార్తలు',
                      sub: 'English menus with Telugu news articles',
                    },
                  ] as const
                ).map((opt) => {
                  const active = language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLanguage(opt.id)}
                      className={`w-full p-4 rounded-[6px] border flex items-center justify-between gap-3 text-left transition-colors ${
                        active
                          ? dark
                            ? 'bg-[#3A1219] border-[#C8102E]'
                            : 'bg-[#FDECEF] border-[#C8102E]'
                          : dark
                            ? 'bg-[#132436] border-[#23384F]'
                            : 'bg-white border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold font-telugu">{opt.title}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            dark ? 'text-slate-400' : 'text-neutral-500'
                          }`}
                        >
                          {opt.sub}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[#C8102E] border-[#C8102E] text-white'
                            : dark
                              ? 'border-slate-500'
                              : 'border-neutral-300'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 py-1">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-10 h-10 rounded-[6px] flex items-center justify-center shrink-0 ${
                    dark ? 'bg-[#3A1219]' : 'bg-[#FDECEF]'
                  }`}
                >
                  <MapPin className="w-5 h-5 text-[#C8102E]" />
                </span>
                <div>
                  <h2 className="text-lg font-bold font-telugu">మీ ప్రాంతం ఎంచుకోండి</h2>
                  <p className={`text-xs font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
                    రాష్ట్రం › జిల్లా › నియోజకవర్గం › మండలం › గ్రామం
                  </p>
                </div>
              </div>

              <LocationCascadeForm
                directory={directory}
                value={location}
                onChange={setLocation}
                dark={dark}
                language={language}
                loading={directoryLoading}
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 py-1">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-10 h-10 rounded-[6px] flex items-center justify-center shrink-0 ${
                    dark ? 'bg-[#3A1219]' : 'bg-[#FDECEF]'
                  }`}
                >
                  <Bell className="w-5 h-5 text-[#C8102E]" />
                </span>
                <div>
                  <h2 className="text-lg font-bold font-telugu">నోటిఫికేషన్ ఎంపికలు</h2>
                  <p className={`text-xs font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
                    మీకు కావాల్సిన అలర్ట్‌లను ఎప్పుడైనా మార్చుకోవచ్చు.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {NOTIF_ITEMS.map((item) => {
                  const enabled = notifications[item.key];
                  return (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-[6px] border flex items-center justify-between gap-3 ${
                        dark
                          ? 'bg-[#132436] border-[#23384F]'
                          : 'bg-white border-neutral-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold font-telugu">{item.titleTe}</p>
                        <p
                          className={`text-xs mt-0.5 font-telugu ${
                            dark ? 'text-slate-400' : 'text-neutral-500'
                          }`}
                        >
                          {item.descTe}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() =>
                          setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className={`w-11 h-6 rounded-[4px] p-0.5 flex items-center shrink-0 transition-colors ${
                          enabled ? 'bg-[#C8102E] justify-end' : 'bg-neutral-300 justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-[3px] bg-white block shadow-sm" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className={`text-[11px] font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
                ఈ ఎంపికలు వెబ్‌లో స్థానికంగా సేవ్ చేయబడతాయి మరియు Android యాప్‌లో Firebase (FCM) నోటిఫికేషన్ టాపిక్‌లకు ఆటోమేటిక్‌గా సింక్ అవుతాయి.
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="py-4 space-y-5 text-center flex flex-col items-center">
              <span
                className={`w-14 h-14 rounded-lg flex items-center justify-center ${
                  dark ? 'bg-[#3A1219]' : 'bg-[#FDECEF]'
                }`}
              >
                <UserCheck className="w-7 h-7 text-[#C8102E]" />
              </span>
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold font-telugu">మీ బుక్‌మార్క్‌లను సింక్ చేయండి</h2>
                <p
                  className={`text-sm max-w-sm font-telugu ${
                    dark ? 'text-slate-300' : 'text-neutral-600'
                  }`}
                >
                  Google ఖాతాతో సైన్ ఇన్ చేసి సేవ్ చేసిన వార్తలను అన్ని పరికరాల్లో పొందండి, లేదా అతిథిగా వెంటనే వార్తలు చదవండి.
                </p>
              </div>

              {signedInEmail ? (
                <div
                  className={`w-full p-3.5 rounded-[6px] border text-sm font-semibold ${
                    dark
                      ? 'bg-[#132436] border-emerald-500/40 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  Signed in as {signedInEmail}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void onSignInGoogle()}
                  className="w-full py-3 px-4 bg-[#C8102E] hover:bg-[#9E0B23] text-white text-sm font-semibold rounded-[4px] transition-colors disabled:opacity-60 font-telugu"
                >
                  {signingIn ? 'సైన్ ఇన్ అవుతోంది...' : 'Google తో సైన్ ఇన్ చేయండి'}
                </button>
              )}

              {authError && (
                <p className="text-xs text-[#C8102E] leading-relaxed">{authError}</p>
              )}

              <button
                type="button"
                onClick={finish}
                className={`w-full py-2.5 px-4 text-sm font-semibold rounded-[4px] border font-telugu ${
                  dark
                    ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                    : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                {signedInEmail ? 'వార్తలు చదవడం ప్రారంభించండి' : 'లాగిన్ దాటవేసి అతిథిగా కొనసాగండి'}
              </button>
            </div>
          )}
        </div>

        {/* Footer buttons */}
        {step < 4 && (
          <div
            className={`px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0 ${
              dark ? 'border-[#23384F]' : 'border-neutral-200'
            }`}
          >
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[4px] border font-telugu ${
                  dark
                    ? 'border-[#23384F] text-slate-200'
                    : 'border-neutral-300 text-neutral-800'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>వెనుకకు</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] font-telugu"
            >
              <span>{step === 0 ? 'ప్రారంభించండి' : 'తదుపరి'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
