import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';

type Props = {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  required?: boolean;
};

const RU_MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const RU_DOW = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const EN_DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function isoToDisplay(iso: string) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function displayToIso(text: string) {
  const m = text.trim().match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (!m) return '';
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIso(iso: string) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function buildCells(month: Date) {
  const first = startOfMonth(month);
  const mondayIndex = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - mondayIndex);
  return Array.from({ length: 42 }, (_, i) => {
    const cell = new Date(start);
    cell.setDate(start.getDate() + i);
    return cell;
  });
}

export default function DateField({ value, onChange, label, required }: Props) {
  const { locale, tr } = useI18n();
  const isRu = locale !== 'en';
  const [text, setText] = useState(isoToDisplay(value));
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => parseIso(value) || new Date());
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    setText(isoToDisplay(value));
    const parsed = parseIso(value);
    if (parsed) setCursor(parsed);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const months = isRu ? RU_MONTHS : EN_MONTHS;
  const dow = isRu ? RU_DOW : EN_DOW;
  const cells = useMemo(() => buildCells(cursor), [cursor]);
  const selectedIso = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  const todayIso = toIso(new Date());

  function commitIso(iso: string) {
    onChange(iso);
    setText(isoToDisplay(iso));
    if (iso) {
      const parsed = parseIso(iso);
      if (parsed) setCursor(parsed);
    }
  }

  return (
    <div className="date-field" ref={rootRef}>
      {label ? <span className="date-field-label">{label}</span> : null}
      <div className="date-field-row">
        <input
          type="text"
          inputMode="numeric"
          className="date-field-input"
          placeholder={tr('дд.мм.гггг', 'dd.mm.yyyy')}
          value={text}
          required={required}
          aria-label={label || tr('Дата', 'Date')}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            const iso = displayToIso(next);
            if (iso || !next.trim()) onChange(iso);
          }}
          onBlur={() => {
            const iso = displayToIso(text);
            if (iso) {
              commitIso(iso);
            } else if (!text.trim()) {
              onChange('');
              setText('');
            } else {
              setText(isoToDisplay(value));
            }
          }}
        />
        <button
          type="button"
          className={`date-field-toggle ${open ? 'is-open' : ''}`}
          aria-label={tr('Календарь', 'Calendar')}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((prev) => !prev)}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="1.5" y="2.5" width="13" height="12" rx="0" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M1.5 6.5h13M5 1v3M11 1v3" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </div>
      {open && (
        <div className="date-picker" id={listId} role="dialog" aria-label={tr('Календарь', 'Calendar')}>
          <div className="date-picker-head">
            <button
              type="button"
              className="date-picker-nav"
              aria-label={tr('Предыдущий месяц', 'Previous month')}
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            >
              ‹
            </button>
            <strong className="date-picker-title">
              {months[cursor.getMonth()]} {cursor.getFullYear()}
            </strong>
            <button
              type="button"
              className="date-picker-nav"
              aria-label={tr('Следующий месяц', 'Next month')}
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            >
              ›
            </button>
          </div>
          <div className="date-picker-dow" aria-hidden="true">
            {dow.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="date-picker-grid" role="grid">
            {cells.map((cell) => {
              const iso = toIso(cell);
              const outside = cell.getMonth() !== cursor.getMonth();
              const isSelected = iso === selectedIso;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso + String(outside)}
                  type="button"
                  role="gridcell"
                  className={[
                    'date-picker-day',
                    outside ? 'is-outside' : '',
                    isSelected ? 'is-selected' : '',
                    isToday ? 'is-today' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => {
                    commitIso(iso);
                    setOpen(false);
                  }}
                >
                  {cell.getDate()}
                </button>
              );
            })}
          </div>
          <div className="date-picker-foot">
            <button
              type="button"
              className="date-picker-link"
              onClick={() => {
                onChange('');
                setText('');
                setOpen(false);
              }}
            >
              {tr('Очистить', 'Clear')}
            </button>
            <button
              type="button"
              className="date-picker-link"
              onClick={() => {
                commitIso(todayIso);
                setOpen(false);
              }}
            >
              {tr('Сегодня', 'Today')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
