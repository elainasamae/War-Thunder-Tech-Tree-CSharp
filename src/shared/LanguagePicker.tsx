import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { saveLanguagePreference, siteLanguage, siteLocales, uiText, type SiteLanguage } from './site-language';

// Flags are SVG files (src/shared/flags), not emoji: Windows shows flag emoji as two letters.
// They are inlined into the bundle as data URLs, so they show at once with no extra request.
const flagFiles = import.meta.glob<string>('./flags/*.svg', { query: '?raw', import: 'default', eager: true });
const flagUrls: Record<string, string> = Object.fromEntries(
  Object.entries(flagFiles).map(([path, svg]) => [
    path.slice('./flags/'.length, -'.svg'.length),
    `data:image/svg+xml,${encodeURIComponent(svg.trim())}`,
  ]),
);
const flagSrc = (flag: string) => flagUrls[flag] ?? '';
const currentIndex = Math.max(0, siteLocales.findIndex((locale) => locale.code === siteLanguage));

/** The header's language switch: the current language's flag and short name; a list of every
 *  language with its flag and own name. A native <select> cannot show pictures in its options. */
export function LanguagePicker() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(currentIndex);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLLIElement | null)[]>([]);
  const listId = useId();
  const current = siteLocales[currentIndex];
  const label = uiText('网站语言');

  useEffect(() => {
    if (open) options.current[active]?.focus();
  }, [open, active]);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  function show(index = currentIndex) {
    setActive(index);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    button.current?.focus();
  }
  function choose(code: SiteLanguage) {
    close();
    if (code !== siteLanguage) saveLanguagePreference(code);
  }
  function onButtonKey(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      show();
    }
  }
  function onListKey(event: KeyboardEvent) {
    const last = siteLocales.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: active === last ? 0 : active + 1,
      ArrowUp: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(siteLocales[active].code);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div
      ref={root}
      className="site-language-control"
      onBlur={(event) => {
        // Without a target the window itself lost the focus (another program, a screenshot tool): the list stays.
        if (open && event.relatedTarget && !root.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="site-language-button"
        aria-label={`${label}${siteLanguage.startsWith('zh') ? '：' : ': '}${current.name}`}
        title={current.name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        data-language={current.code}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onButtonKey}
      >
        <img className="site-flag" src={flagSrc(current.flag)} alt="" width={21} height={14} />
        <span className="site-language-short" lang={current.tag}>{current.short}</span>
        <ChevronDown className="site-language-chevron" size={14} aria-hidden="true" />
      </button>
      {open && (
        <ul id={listId} role="listbox" aria-label={label} className="site-language-menu" onKeyDown={onListKey}>
          {siteLocales.map((locale, index) => (
            <li
              key={locale.code}
              ref={(element) => {
                options.current[index] = element;
              }}
              role="option"
              tabIndex={-1}
              lang={locale.tag}
              aria-label={locale.name}
              aria-selected={locale.code === siteLanguage}
              data-language={locale.code}
              onClick={() => choose(locale.code)}
              onPointerMove={() => setActive(index)}
            >
              <img className="site-flag" src={flagSrc(locale.flag)} alt="" width={21} height={14} />
              <span className="site-language-name">{locale.name}</span>
              <span className="site-language-code">{locale.short}</span>
              {locale.code === siteLanguage && <Check size={15} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
