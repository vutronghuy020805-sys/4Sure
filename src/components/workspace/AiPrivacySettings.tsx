import React, { useEffect, useState } from 'react';
import { Cloud, Cpu, Lock, ShieldCheck, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import {
  getAiPrivacyMode,

  getLocalLlmConfig,

  onAiPrivacyChange,
  PRIVACY_MODE_INFO,

  setAiPrivacyMode,
  setLocalLlmConfig,
  testLocalLlm,
  type AiPrivacyMode,
} from '../../utils/aiPrivacy';
import { GhostButton, PrimaryButton, Section } from '../seller/ui';

const ICON: Record<AiPrivacyMode, typeof Lock> = { local_only: Lock, privacy_ai: Cpu, cloud_ai: Cloud };

/** Hook: current privacy mode, re-rendered when it changes anywhere in the app. */
export function useAiPrivacyMode(): AiPrivacyMode {
  const [mode, setMode] = useState(getAiPrivacyMode);
  useEffect(() => onAiPrivacyChange(() => setMode(getAiPrivacyMode())), []);
  return mode;
}

export const AiPrivacySettings: React.FC<{ lang: 'vi' | 'en' }> = ({ lang }) => {
  const vi = lang === 'vi';
  const mode = useAiPrivacyMode();



  const [llm, setLlm] = useState(getLocalLlmConfig);
  const [test, setTest] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; text?: string }>({ state: 'idle' });

  const choose = (m: AiPrivacyMode) => {

    setAiPrivacyMode(m);
  };

  const runTest = async () => {
    setLocalLlmConfig(llm);
    setTest({ state: 'loading' });
    try {
      const models = await testLocalLlm(llm);
      setTest({ state: 'ok', text: models.length ? `${vi ? 'Model có sẵn' : 'Models'}: ${models.slice(0, 6).join(', ')}` : vi ? 'Kết nối được, chưa thấy model nào.' : 'Connected, no models listed.' });
    } catch (e) {
      setTest({
        state: 'error',
        text: vi
          ? `Không kết nối được (${e instanceof Error ? e.message : 'lỗi'}). Với Ollama, chạy với OLLAMA_ORIGINS cho phép trang này (CORS).`
          : `Could not connect (${e instanceof Error ? e.message : 'error'}). For Ollama, set OLLAMA_ORIGINS to allow this page (CORS).`,
      });
    }
  };

  return (
    <Section
      title={vi ? 'Quyền riêng tư AI' : 'AI privacy'}
      subtitle={vi ? 'Chọn nơi Dolphin được phép gửi câu hỏi. Số liệu luôn được tính trên máy bạn — AI chỉ diễn đạt lại.' : 'Choose where Dolphin may send questions. Numbers are always computed locally — AI only rephrases.'}
    >
      <p className="mb-4 rounded-control bg-primary-soft p-3 text-sm text-fg">{vi ? 'Cloud AI được bật mặc định. Câu hỏi và số liệu tổng hợp (bao gồm mã SKU) được gửi qua EcomPulse tới nhà cung cấp AI được cấu hình (Groq hoặc Gemini) để phân tích. Không gửi file Excel gốc hay thông tin người mua. Bạn có thể chọn Local Only bên dưới để tắt.' : 'Cloud AI is on by default. Questions and aggregated figures, including SKU codes, are sent through EcomPulse to the configured AI provider (Groq or Gemini). Raw Excel files and buyer details are not sent. Select Local Only below to disable it.'}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3" role="radiogroup" aria-label={vi ? 'Chế độ AI' : 'AI mode'}>
        {(Object.keys(PRIVACY_MODE_INFO) as AiPrivacyMode[]).map((m) => {
          const Icon = ICON[m];
          const info = PRIVACY_MODE_INFO[m];
          const active = mode === m;
          return (
            <button
              key={m}
              role="radio"
              aria-checked={active}
              onClick={() => choose(m)}
              className={`rounded-control border p-3.5 text-left ${active ? 'border-primary bg-primary-soft ring-2 ring-primary/20' : 'border-line hover:bg-hover'}`}
            >
              <div className={`flex items-center gap-2 text-sm font-semibold ${active ? 'text-primary' : 'text-fg'}`}>
                <Icon className="h-4 w-4" aria-hidden /> {vi ? info.vi : info.en}
                {active && <CheckCircle2 className="ml-auto h-4 w-4" aria-label={vi ? 'Đang chọn' : 'Selected'} />}
              </div>
              <p className="mt-1 text-small leading-relaxed text-muted">{vi ? info.descVi : info.descEn}</p>
            </button>
          );
        })}
      </div>

      {mode === 'privacy_ai' && (
        <div className="mt-4 rounded-control border border-line bg-surface-2 p-4">
          <h3 className="mb-2 text-sm font-semibold text-fg">{vi ? 'Mô hình trên máy (OpenAI-compatible: Ollama, LM Studio, llama.cpp…)' : 'On-device model (OpenAI-compatible)'}</h3>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_200px_auto]">
            <label className="text-small font-medium text-muted">
              {vi ? 'Địa chỉ' : 'Base URL'}
              <input value={llm.baseUrl} onChange={(e) => setLlm({ ...llm, baseUrl: e.target.value })} className="mt-1 min-h-10 w-full rounded-control border border-line bg-surface px-2.5 text-sm text-fg" />
            </label>
            <label className="text-small font-medium text-muted">
              Model
              <input value={llm.model} onChange={(e) => setLlm({ ...llm, model: e.target.value })} className="mt-1 min-h-10 w-full rounded-control border border-line bg-surface px-2.5 text-sm text-fg" />
            </label>
            <GhostButton onClick={runTest}>
              {test.state === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {vi ? 'Lưu & kiểm tra' : 'Save & test'}
            </GhostButton>
          </div>
          {test.state === 'ok' && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-up">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> {test.text}
            </p>
          )}
          {test.state === 'error' && (
            <p className="mt-3 flex items-start gap-1.5 rounded-control bg-down-soft px-3 py-2 text-sm text-down">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {test.text}
            </p>
          )}
        </div>
      )}
    </Section>
  );
};
