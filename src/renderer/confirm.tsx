import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from './i18n';

type ConfirmRequest = {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Single OK button, no cancel. */
  alertOnly?: boolean;
};

type PromptRequest = ConfirmRequest & {
  defaultValue?: string;
  placeholder?: string;
};

type ConfirmApi = {
  confirm: (message: string, opts?: Omit<ConfirmRequest, 'message'>) => Promise<boolean>;
  prompt: (message: string, opts?: Omit<PromptRequest, 'message'>) => Promise<string | null>;
};

const ConfirmContext = createContext<ConfirmApi | null>(null);

let bridge: ConfirmApi | null = null;

/** Promise-based confirm for any module (call sites must await). */
export function askConfirm(message: string, opts?: Omit<ConfirmRequest, 'message'>): Promise<boolean> {
  if (bridge) return bridge.confirm(message, opts);
  return Promise.resolve(window.confirm(message));
}

export function askPrompt(message: string, opts?: Omit<PromptRequest, 'message'>): Promise<string | null> {
  if (bridge) return bridge.prompt(message, opts);
  const value = window.prompt(message, opts?.defaultValue ?? '');
  return Promise.resolve(value);
}

export function askAlert(message: string, opts?: Omit<ConfirmRequest, 'message' | 'alertOnly'>): Promise<void> {
  return askConfirm(message, { ...opts, alertOnly: true }).then(() => undefined);
}

export function useConfirm() {
  const api = useContext(ConfirmContext);
  if (!api) {
    return {
      confirm: askConfirm,
      prompt: askPrompt,
    };
  }
  return api;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { tr } = useI18n();
  const [confirmReq, setConfirmReq] = useState<(ConfirmRequest & { id: number }) | null>(null);
  const [promptReq, setPromptReq] = useState<(PromptRequest & { id: number }) | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const confirmWait = useRef<{ resolve: (v: boolean) => void } | null>(null);
  const promptWait = useRef<{ resolve: (v: string | null) => void } | null>(null);
  const idRef = useRef(1);

  const confirm = useCallback((message: string, opts?: Omit<ConfirmRequest, 'message'>) => {
    return new Promise<boolean>((resolve) => {
      confirmWait.current = { resolve };
      setConfirmReq({ id: idRef.current++, message, ...opts });
    });
  }, []);

  const prompt = useCallback((message: string, opts?: Omit<PromptRequest, 'message'>) => {
    return new Promise<string | null>((resolve) => {
      promptWait.current = { resolve };
      setPromptValue(opts?.defaultValue ?? '');
      setPromptReq({ id: idRef.current++, message, ...opts });
    });
  }, []);

  const api = useMemo(() => ({ confirm, prompt }), [confirm, prompt]);

  useEffect(() => {
    bridge = api;
    return () => {
      if (bridge === api) bridge = null;
    };
  }, [api]);

  function finishConfirm(value: boolean) {
    confirmWait.current?.resolve(value);
    confirmWait.current = null;
    setConfirmReq(null);
  }

  function finishPrompt(value: string | null) {
    promptWait.current?.resolve(value);
    promptWait.current = null;
    setPromptReq(null);
  }

  const overlay = (confirmReq || promptReq) ? (
    <div className="app-dialog-backdrop" role="presentation" onClick={() => {
      if (confirmReq) finishConfirm(false);
      if (promptReq) finishPrompt(null);
    }}>
      <div
        className="app-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="app-dialog-title" id="app-dialog-title">
          {(confirmReq?.title || promptReq?.title) || tr('Подтверждение', 'Confirm')}
        </div>
        <div className="app-dialog-body">
          {(confirmReq?.message || promptReq?.message || '').split('\n').map((line) => (
            <p key={line}>{line}</p>
          ))}
          {promptReq && (
            <input
              className="app-dialog-input"
              value={promptValue}
              placeholder={promptReq.placeholder || ''}
              autoFocus
              onChange={(e) => setPromptValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') finishPrompt(promptValue);
                if (e.key === 'Escape') finishPrompt(null);
              }}
            />
          )}
        </div>
        <div className="app-dialog-actions">
          {!(confirmReq?.alertOnly) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => (confirmReq ? finishConfirm(false) : finishPrompt(null))}
            >
              {confirmReq?.cancelLabel || promptReq?.cancelLabel || tr('Отмена', 'Cancel')}
            </button>
          )}
          <button
            type="button"
            className={`btn ${confirmReq?.danger ? 'btn-danger' : 'btn-primary'}`}
            autoFocus={!promptReq}
            onClick={() => (confirmReq ? finishConfirm(true) : finishPrompt(promptValue))}
          >
            {confirmReq?.confirmLabel || promptReq?.confirmLabel || tr('OK', 'OK')}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <ConfirmContext.Provider value={api}>
      {children}
      {overlay ? createPortal(overlay, document.body) : null}
    </ConfirmContext.Provider>
  );
}
