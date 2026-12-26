import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Globe,
  KeyRound,
  Mic,
  MousePointerClick,
} from "lucide-react";
import { cn } from "../lib/utils";
import { MutterMark } from "./MutterMark";
import { Keycap, MButton, Segmented } from "./ui";
import WindowControls from "../WindowControls";
import LanguageSelector from "../ui/LanguageSelector";
import { HotkeyInput } from "../ui/HotkeyInput";
import { usePermissions } from "../../hooks/usePermissions";
import { useHotkeyRegistration } from "../../hooks/useHotkeyRegistration";
import { useConnectionAutoCheck } from "../../hooks/useConnectionAutoCheck";
import { useSettingsStore } from "../../stores/settingsStore";
import { formatHotkeyListLabel, getDefaultHotkey, parseHotkeyList } from "../../utils/hotkeys";
import { validateHotkeyForSlot } from "../../utils/hotkeyValidation";
import { getCachedPlatform } from "../../utils/platform";
import { openExternalLink } from "../../utils/externalLinks";
import { LEGACY_ONBOARDING_STEP_KEY, ONBOARDING_SESSION_KEY } from "../onboarding/flow";
import registry from "../../config/languageRegistry.json";
import modelRegistryData from "../../models/modelRegistryData.json";
import { pickDefaultModelId } from "../../models/providerDefaultModel";
import logger from "../../utils/logger";

type StepId = "welcome" | "mic" | "access" | "shortcut" | "language" | "speech" | "done";
type ProviderId = "groq" | "sarvam" | "openai";

const STEP_KEY = "mutterOnboardingStep";
const platform = getCachedPlatform();

const PROVIDERS: Array<{
  id: ProviderId;
  model: string;
  keyUrl: string;
  placeholder: string;
}> = [
  {
    id: "groq",
    model: "whisper-large-v3-turbo",
    keyUrl: "https://console.groq.com/keys",
    placeholder: "gsk_…",
  },
  {
    id: "sarvam",
    model: "saaras:v4",
    keyUrl: "https://dashboard.sarvam.ai/",
    placeholder: "sk_…",
  },
  {
    id: "openai",
    model: "gpt-4o-mini-transcribe",
    keyUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-…",
  },
];

// Clean-up (self-correction, punctuation) runs on an LLM. Groq and OpenAI keys
// serve both; Sarvam is speech only, so clean-up stays on Groq for later.
function cleanupModelFor(provider: ProviderId): string | null {
  if (provider === "sarvam") return null;
  const entry = modelRegistryData.cloudProviders.find((item) => item.id === provider);
  return entry ? pickDefaultModelId(entry) : null;
}

const QUICK_LANGUAGES = ["auto", "en-US", "hi"];

function keysOf(hotkey: string): string[] {
  return formatHotkeyListLabel(hotkey)
    .split(" / ")[0]
    .split("+")
    .map((key) => key.trim())
    .filter(Boolean);
}

/** A small live level meter shown once the microphone is allowed. */
function MicMeter({ enabled }: { enabled: boolean }) {
  const barsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!enabled || !navigator.mediaDevices?.getUserMedia) return undefined;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    let stopped = false;
    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((media) => {
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(media).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        setLive(true);
        const levels = new Array(24).fill(0);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) sum += ((v - 128) / 128) ** 2;
          const rms = Math.sqrt(sum / data.length);
          levels.shift();
          levels.push(Math.min(1, rms * 6));
          levels.forEach((level, i) => {
            const bar = barsRef.current[i];
            if (bar) bar.style.height = `${4 + level * 36}px`;
          });
          frame = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => setLive(false));
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
    };
  }, [enabled]);

  return (
    <div
      className="flex h-[72px] items-center justify-center gap-[5px] rounded-2xl border border-white/[0.08] bg-[#111111]"
      aria-hidden="true"
    >
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            barsRef.current[i] = el;
          }}
          className={cn("w-[4px] rounded-full", live ? "bg-[#FF6B1A]" : "bg-white/[0.14]")}
          style={{ height: 4, transition: "height 60ms linear" }}
        />
      ))}
    </div>
  );
}

function OptionCard({
  selected,
  onClick,
  title,
  body,
  tag,
  icon,
}: {
  selected: boolean;
  onClick: () => void;
  title: React.ReactNode;
  body?: React.ReactNode;
  tag?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "mutter-press flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-start",
        selected
          ? "border-white/[0.5] bg-[#181818]"
          : "border-white/[0.08] bg-[#111111] hover:border-white/[0.14] hover:bg-[#151515]"
      )}
    >
      {icon && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#1F1F1F] text-white">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[15px] font-medium text-white">
          {title}
          {tag && (
            <span className="mutter-mono text-[10.5px] uppercase tracking-[1.4px] text-[#8A8A8A]">
              {tag}
            </span>
          )}
        </span>
        {body && <span className="mt-0.5 block text-[13px] text-[#A3A3A3]">{body}</span>}
      </span>
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-white bg-white text-black" : "border-white/[0.2]"
        )}
        aria-hidden="true"
      >
        {selected && <Check size={12} strokeWidth={3} />}
      </span>
    </button>
  );
}

export default function MutterOnboarding({
  onComplete,
}: {
  onComplete: (options: { setupMode: string }) => void;
}) {
  const { t } = useTranslation();
  const steps = useMemo<StepId[]>(
    () =>
      platform === "darwin"
        ? ["welcome", "mic", "access", "shortcut", "language", "speech", "done"]
        : ["welcome", "mic", "shortcut", "language", "speech", "done"],
    []
  );
  const [step, setStep] = useState<StepId>(() => {
    try {
      const saved = localStorage.getItem(STEP_KEY) as StepId | null;
      return saved && steps.includes(saved) ? saved : "welcome";
    } catch {
      return "welcome";
    }
  });
  const index = steps.indexOf(step);
  const go = useCallback((next: StepId) => {
    setStep(next);
    try {
      localStorage.setItem(STEP_KEY, next);
    } catch {
      // Resume is a convenience only.
    }
  }, []);
  const next = () => go(steps[Math.min(steps.length - 1, index + 1)]);
  const back = () => go(steps[Math.max(0, index - 1)]);

  useEffect(() => {
    void window.electronAPI?.setOnboardingActive?.(true);
    void window.electronAPI?.setOnboardingWindowMode?.("expanded");
  }, []);

  // ---- Permissions ----
  const [permissionNote, setPermissionNote] = useState<string | null>(null);
  const permissions = usePermissions(
    (dialog) => setPermissionNote(dialog.description || dialog.title),
    { macAccessibilityChecksEnabled: step === "access" }
  );

  // ---- Shortcut ----
  const store = useSettingsStore();
  const [hotkey, setHotkey] = useState<string>(
    () => parseHotkeyList(store.dictationKey)[0] || getDefaultHotkey()
  );
  const [editingHotkey, setEditingHotkey] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [supportsHold, setSupportsHold] = useState(true);
  useEffect(() => {
    let cancelled = false;
    void window.electronAPI?.getEffectiveDefaultHotkey?.().then((key) => {
      const effective = parseHotkeyList(key)[0];
      if (!cancelled && effective && !parseHotkeyList(store.dictationKey)[0]) setHotkey(effective);
    });
    return () => {
      cancelled = true;
    };
    // Only the first suggestion matters; a pick made here wins afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let cancelled = false;
    void window.electronAPI?.getHotkeyModeInfo?.(hotkey).then((info) => {
      if (cancelled || !info) return;
      setSupportsHold(info.supportsPushToTalk);
      if (!info.supportsPushToTalk) store.setActivationMode("tap");
      // New users default to hold-to-talk where it works, as the old flow did.
      else if (localStorage.getItem("activationMode") === null) store.setActivationMode("push");
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotkey]);
  const hotkeyFailure = useRef<string | null>(null);
  const { registerHotkey, isRegistering } = useHotkeyRegistration({
    onSuccess: (registered) => {
      store.setDictationKey(registered);
    },
    onError: (message) => {
      hotkeyFailure.current = message;
    },
    showSuccessToast: false,
    showErrorToast: false,
  });
  const confirmShortcut = async () => {
    hotkeyFailure.current = null;
    setHotkeyError(null);
    const ok = await registerHotkey(hotkey);
    if (!ok) {
      setHotkeyError(hotkeyFailure.current ?? t("mutter.onboarding.shortcut.inUse"));
      return;
    }
    next();
  };

  // ---- Speech provider ----
  const [provider, setProvider] = useState<ProviderId>(() => {
    const saved = store.cloudTranscriptionProvider;
    return saved === "sarvam" || saved === "openai" ? saved : "groq";
  });
  const keyFor = (id: ProviderId) =>
    id === "groq" ? store.groqApiKey : id === "sarvam" ? store.sarvamApiKey : store.openaiApiKey;
  const [draftKey, setDraftKey] = useState(() => keyFor(provider) || "");
  useEffect(() => {
    setDraftKey(keyFor(provider) || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);
  const providerInfo = PROVIDERS.find((item) => item.id === provider)!;
  const check = useConnectionAutoCheck({
    config: {
      scope: "transcription",
      provider,
      apiKey: draftKey.trim(),
      model: providerInfo.model,
    },
    ready: step === "speech" && draftKey.trim().length > 8,
  });

  const saveSpeech = () => {
    const key = draftKey.trim();
    if (!key) return;
    if (provider === "groq") store.setGroqApiKey(key);
    else if (provider === "sarvam") store.setSarvamApiKey(key);
    else store.setOpenaiApiKey(key);
    store.setCloudTranscriptionForAllScopes({
      useLocalWhisper: false,
      cloudTranscriptionMode: "byok",
      cloudTranscriptionProvider: provider,
      cloudTranscriptionModel: providerInfo.model,
    });
    const cleanupModel = cleanupModelFor(provider);
    if (cleanupModel) {
      store.setCleanupMode("providers");
      store.setCleanupCloudMode("byok");
      store.switchReasoningProvider("dictationCleanup", provider, cleanupModel);
    }
    next();
  };

  // ---- Finish ----
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    setFinishError(null);
    try {
      const ok = await registerHotkey(hotkey);
      if (!ok) {
        setFinishError(hotkeyFailure.current ?? t("mutter.onboarding.shortcut.inUse"));
        return;
      }
      await window.electronAPI?.saveAllKeysToEnv?.();
      await window.electronAPI?.markBundleMigrated?.();
      await window.electronAPI?.setOnboardingWindowMode?.("restore");
      // Mutter has no accounts: the app runs as a guest with the user's own keys.
      localStorage.setItem("authenticationSkipped", "true");
      localStorage.setItem("skipAuth", "true");
      localStorage.removeItem(ONBOARDING_SESSION_KEY);
      localStorage.removeItem(LEGACY_ONBOARDING_STEP_KEY);
      localStorage.removeItem(STEP_KEY);
      localStorage.setItem("onboardingCompleted", "true");
      onComplete({ setupMode: "byok" });
    } catch (error) {
      logger.error("Failed to finish Mutter onboarding", { error }, "onboarding");
      setFinishError(t("common.unknownError"));
    } finally {
      setFinishing(false);
    }
  };

  const keys = keysOf(hotkey);
  const languageLabel = (code: string) =>
    code === "auto"
      ? t("mutter.onboarding.language.auto")
      : (registry.languages.find((lang) => lang.code === code)?.label ?? code);
  const providerName = (id: ProviderId) => t(`mutter.onboarding.speech.${id}.name`);

  // ---- Step bodies ----
  let title: React.ReactNode;
  let body: React.ReactNode;
  let content: React.ReactNode = null;
  let primary: React.ReactNode;
  let secondary: React.ReactNode = null;

  switch (step) {
    case "welcome":
      title = t("mutter.onboarding.welcome.title");
      body = t("mutter.onboarding.welcome.body");
      content = (
        <div className="grid gap-2.5">
          {(["one", "two", "three"] as const).map((key, i) => (
            <div
              key={key}
              className="mutter-rise flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3"
              style={{ "--i": i + 2 } as React.CSSProperties}
            >
              <span className="mutter-mono w-5 text-[12px] text-[#737373]">0{i + 1}</span>
              <span className="text-[14px] text-[#EDEDED]">
                {t(`mutter.onboarding.welcome.points.${key}`)}
              </span>
            </div>
          ))}
        </div>
      );
      primary = (
        <MButton variant="primary" size="lg" full iconRight={ArrowRight} onClick={next}>
          {t("mutter.onboarding.welcome.action")}
        </MButton>
      );
      break;
    case "mic":
      title = t("mutter.onboarding.mic.title");
      body = t("mutter.onboarding.mic.body");
      content = (
        <div className="grid gap-3">
          <MicMeter enabled={permissions.micPermissionGranted} />
          <p className="text-center text-[13px] text-[#8A8A8A]">
            {permissions.micPermissionGranted
              ? t("mutter.onboarding.mic.granted")
              : (permissions.micPermissionError ??
                permissionNote ??
                t("mutter.onboarding.mic.hint"))}
          </p>
        </div>
      );
      primary = permissions.micPermissionGranted ? (
        <MButton variant="primary" size="lg" full iconRight={ArrowRight} onClick={next}>
          {t("mutter.onboarding.continue")}
        </MButton>
      ) : (
        <MButton
          variant="primary"
          size="lg"
          full
          icon={Mic}
          onClick={() => void permissions.requestMicPermission()}
        >
          {t("mutter.onboarding.mic.action")}
        </MButton>
      );
      if (!permissions.micPermissionGranted) {
        secondary = (
          <MButton variant="ghost" size="md" onClick={next}>
            {t("mutter.onboarding.notNow")}
          </MButton>
        );
      }
      break;
    case "access":
      title = t("mutter.onboarding.access.title");
      body = t("mutter.onboarding.access.body");
      content = (
        <div className="flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-4">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#1F1F1F]">
            <MousePointerClick size={18} />
          </span>
          <span className="flex-1 text-[14px] text-[#EDEDED]">
            {permissions.accessibilityPermissionGranted
              ? t("mutter.onboarding.access.granted")
              : t("mutter.onboarding.access.hint")}
          </span>
          {permissions.accessibilityPermissionGranted && (
            <Check size={18} className="text-[#FF6B1A]" />
          )}
        </div>
      );
      primary = permissions.accessibilityPermissionGranted ? (
        <MButton variant="primary" size="lg" full iconRight={ArrowRight} onClick={next}>
          {t("mutter.onboarding.continue")}
        </MButton>
      ) : (
        <MButton
          variant="primary"
          size="lg"
          full
          onClick={() => void permissions.requestAccessibilityPermission()}
        >
          {t("mutter.onboarding.access.action")}
        </MButton>
      );
      if (!permissions.accessibilityPermissionGranted) {
        secondary = (
          <MButton variant="ghost" size="md" onClick={next}>
            {t("mutter.onboarding.notNow")}
          </MButton>
        );
      }
      break;
    case "shortcut":
      title = t("mutter.onboarding.shortcut.title");
      body = t("mutter.onboarding.shortcut.body");
      content = (
        <div className="grid gap-4">
          <div className="flex min-h-[132px] flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-6">
            {editingHotkey ? (
              <div className="w-full max-w-[320px]">
                <HotkeyInput
                  value={hotkey}
                  autoFocus
                  validate={(value) => validateHotkeyForSlot(value, {}, t)}
                  onValidationError={setHotkeyError}
                  onChange={(value) => {
                    setHotkey(value);
                    setHotkeyError(null);
                    setEditingHotkey(false);
                  }}
                  onBlur={() => setEditingHotkey(false)}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {keys.map((key, i) => (
                  <React.Fragment key={`${key}-${i}`}>
                    {i > 0 && <span className="text-[#737373]">+</span>}
                    <Keycap>{key}</Keycap>
                  </React.Fragment>
                ))}
              </div>
            )}
            {!editingHotkey && (
              <button
                type="button"
                onClick={() => setEditingHotkey(true)}
                className="text-[13px] text-[#A3A3A3] underline decoration-white/20 underline-offset-4 hover:text-white"
              >
                {t("mutter.onboarding.shortcut.change")}
              </button>
            )}
          </div>
          <Segmented
            size="lg"
            value={supportsHold ? store.activationMode : "tap"}
            onChange={(mode) => store.setActivationMode(mode)}
            options={[
              ...(supportsHold
                ? [{ value: "push" as const, label: t("mutter.onboarding.shortcut.hold") }]
                : []),
              { value: "tap" as const, label: t("mutter.onboarding.shortcut.tap") },
            ]}
          />
          <p className="text-center text-[13px] text-[#8A8A8A]">
            {store.activationMode === "push" && supportsHold
              ? t("mutter.onboarding.shortcut.holdHint")
              : t("mutter.onboarding.shortcut.tapHint")}
          </p>
          {hotkeyError && <p className="text-center text-[13px] text-[#FF7B7B]">{hotkeyError}</p>}
        </div>
      );
      primary = (
        <MButton
          variant="primary"
          size="lg"
          full
          iconRight={ArrowRight}
          loading={isRegistering}
          onClick={() => void confirmShortcut()}
        >
          {t("mutter.onboarding.continue")}
        </MButton>
      );
      break;
    case "language": {
      const current = store.preferredLanguage || "auto";
      title = t("mutter.onboarding.language.title");
      body = t("mutter.onboarding.language.body", { count: registry.languages.length - 1 });
      content = (
        <div className="grid gap-2.5" role="radiogroup">
          {QUICK_LANGUAGES.map((code) => (
            <OptionCard
              key={code}
              selected={current === code}
              onClick={() => store.setPreferredLanguage(code)}
              icon={
                code === "auto" ? (
                  <Globe size={18} />
                ) : (
                  <span className="mutter-mono text-[12px] uppercase">{code.split("-")[0]}</span>
                )
              }
              title={languageLabel(code)}
              tag={code === "auto" ? t("mutter.onboarding.recommended") : undefined}
              body={code === "auto" ? t("mutter.onboarding.language.autoBody") : undefined}
            />
          ))}
          <div className="mt-1 grid gap-1.5">
            <span className="mutter-kicker">{t("mutter.onboarding.language.other")}</span>
            <LanguageSelector
              value={QUICK_LANGUAGES.includes(current) ? "" : current}
              onChange={(code) => store.setPreferredLanguage(code)}
              placeholder={t("mutter.onboarding.language.pick", {
                count: registry.languages.length - 1,
              })}
              ariaLabel={t("mutter.onboarding.language.other")}
              size="lg"
            />
          </div>
        </div>
      );
      primary = (
        <MButton variant="primary" size="lg" full iconRight={ArrowRight} onClick={next}>
          {t("mutter.onboarding.continue")}
        </MButton>
      );
      break;
    }
    case "speech":
      title = t("mutter.onboarding.speech.title");
      body = t("mutter.onboarding.speech.body");
      content = (
        <div className="grid gap-2.5" role="radiogroup">
          {PROVIDERS.map((item) => (
            <OptionCard
              key={item.id}
              selected={provider === item.id}
              onClick={() => setProvider(item.id)}
              title={providerName(item.id)}
              tag={item.id === "groq" ? t("mutter.onboarding.recommended") : undefined}
              body={t(`mutter.onboarding.speech.${item.id}.body`)}
            />
          ))}
          <div className="mt-2 grid gap-1.5">
            <div className="flex items-center justify-between">
              <span className="mutter-kicker">
                {t("mutter.onboarding.speech.keyLabel", { provider: providerName(provider) })}
              </span>
              <button
                type="button"
                onClick={() => openExternalLink(providerInfo.keyUrl)}
                className="inline-flex items-center gap-1 text-[12.5px] text-[#A3A3A3] hover:text-white"
              >
                {t("mutter.onboarding.speech.getKey")}
                <ExternalLink size={12} />
              </button>
            </div>
            <div className="flex h-12 items-center rounded-full border border-white/[0.14] bg-[#111111] ps-4 pe-3 focus-within:border-white/[0.4]">
              <KeyRound size={15} className="shrink-0 text-[#737373]" />
              <input
                dir="ltr"
                type="password"
                value={draftKey}
                onChange={(event) => setDraftKey(event.target.value)}
                placeholder={providerInfo.placeholder}
                spellCheck={false}
                autoComplete="off"
                aria-label={t("mutter.onboarding.speech.keyLabel", {
                  provider: providerName(provider),
                })}
                className="input-inline mutter-mono h-full min-w-0 flex-1 bg-transparent px-3 text-[13.5px] text-white outline-none placeholder:text-[#5C5C5C]"
              />
              <span
                className={cn(
                  "shrink-0 text-[12px]",
                  check.phase === "connected"
                    ? "text-[#86C994]"
                    : check.phase === "failed"
                      ? "text-[#FF7B7B]"
                      : "text-[#8A8A8A]"
                )}
              >
                {check.phase === "checking" || check.phase === "waiting"
                  ? t("mutter.onboarding.speech.checking")
                  : check.phase === "connected"
                    ? t("mutter.onboarding.speech.connected")
                    : check.phase === "failed"
                      ? t("mutter.onboarding.speech.rejected")
                      : check.phase === "unverified"
                        ? t("mutter.onboarding.speech.unverified")
                        : ""}
              </span>
            </div>
            <p className="text-[12.5px] text-[#737373]">{t("mutter.onboarding.speech.privacy")}</p>
          </div>
        </div>
      );
      primary = (
        <MButton
          variant="primary"
          size="lg"
          full
          iconRight={ArrowRight}
          disabled={!draftKey.trim() || check.phase === "failed"}
          onClick={saveSpeech}
        >
          {t("mutter.onboarding.continue")}
        </MButton>
      );
      secondary = (
        <MButton variant="ghost" size="md" onClick={next}>
          {t("mutter.onboarding.speech.later")}
        </MButton>
      );
      break;
    case "done":
      title = t("mutter.onboarding.done.title");
      body =
        store.activationMode === "push"
          ? t("mutter.onboarding.done.bodyHold")
          : t("mutter.onboarding.done.bodyTap");
      content = (
        <div className="grid gap-4">
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#111111] py-7">
            {keys.map((key, i) => (
              <React.Fragment key={`${key}-${i}`}>
                {i > 0 && <span className="text-[#737373]">+</span>}
                <Keycap>{key}</Keycap>
              </React.Fragment>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111]">
            {[
              [t("mutter.onboarding.done.shortcut"), keys.join(" + ")],
              [
                t("mutter.onboarding.done.language"),
                languageLabel(store.preferredLanguage || "auto"),
              ],
              [
                t("mutter.onboarding.done.speech"),
                keyFor(provider) ? providerName(provider) : t("mutter.onboarding.done.noKey"),
              ],
              [t("mutter.onboarding.done.storage"), t("mutter.onboarding.done.storageValue")],
            ].map(([label, value], i) => (
              <div
                key={String(label)}
                className={cn(
                  "flex items-center justify-between px-4 py-3 text-[14px]",
                  i > 0 && "border-t border-white/[0.08]"
                )}
              >
                <span className="text-[#A3A3A3]">{label}</span>
                <span className="text-white">{value}</span>
              </div>
            ))}
          </div>
          {finishError && <p className="text-center text-[13px] text-[#FF7B7B]">{finishError}</p>}
        </div>
      );
      primary = (
        <MButton
          variant="primary"
          size="lg"
          full
          loading={finishing}
          iconRight={ArrowRight}
          onClick={() => void finish()}
        >
          {t("mutter.onboarding.done.action")}
        </MButton>
      );
      break;
  }

  const progress = ((index + 1) / steps.length) * 100;

  return (
    <div className="flex h-screen flex-col bg-black text-white">
      <header
        className={cn(
          "relative flex h-12 shrink-0 items-center px-4",
          platform === "darwin" && "ps-20"
        )}
        style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
        data-window-drag-zone=""
      >
        <div className="flex items-center gap-2.5">
          <MutterMark size={22} />
          <span className="text-[14px] font-semibold tracking-[-0.01em]">Mutter</span>
        </div>
        <span className="mutter-kicker absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2">
          {t("mutter.onboarding.stepOf", { current: index + 1, total: steps.length })}
        </span>
        {platform !== "darwin" && (
          <div
            className="ms-auto"
            data-no-window-drag=""
            style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
          >
            <WindowControls />
          </div>
        )}
      </header>
      <div className="h-[2px] shrink-0 bg-white/[0.08]">
        <div
          className="h-full bg-white"
          style={{
            width: `${progress}%`,
            transition: "width 500ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      </div>

      <main className="mutter-scroll flex min-h-0 flex-1 justify-center overflow-y-auto px-6">
        <div key={step} className="flex w-full max-w-[460px] flex-col py-12">
          {index > 0 && step !== "done" ? (
            <button
              type="button"
              onClick={back}
              className="mutter-fade mb-8 inline-flex w-fit items-center gap-1.5 text-[13px] text-[#8A8A8A] hover:text-white"
            >
              <ArrowLeft size={14} />
              {t("mutter.onboarding.back")}
            </button>
          ) : (
            <div className="mb-8 h-5" />
          )}
          {step === "welcome" && (
            <div className="mutter-rise mb-7" style={{ "--i": 0 } as React.CSSProperties}>
              <MutterMark size={56} />
            </div>
          )}
          <h1
            className="mutter-rise mutter-title text-[34px] leading-[1.08]"
            style={{ "--i": 0 } as React.CSSProperties}
          >
            {title}
          </h1>
          <p
            className="mutter-rise mt-3 text-[15px] leading-relaxed text-[#A3A3A3]"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {body}
          </p>
          <div className="mutter-rise mt-8" style={{ "--i": 2 } as React.CSSProperties}>
            {content}
          </div>
          <div
            className="mutter-rise mt-8 grid gap-2 pb-4"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            {primary}
            {secondary && <div className="flex justify-center">{secondary}</div>}
          </div>
          {step === "welcome" && (
            <p className="mt-auto pt-6 text-center text-[11.5px] text-[#5C5C5C]">
              {t("mutter.onboarding.credit")}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
