import { uiText } from '../shared/site-language';
import { StrictMode, useRef, useState, type FormEvent } from 'react';
import { renderSite } from '../shared/render-site';
import { CheckCircle2, Send } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { sendAnonymousForm } from '../shared/form-mail';
import './styles.css';

function FeedbackPage() {
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'editing' | 'sending' | 'sent'>('editing');
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  // Spaces and empty lines alone are no message.
  const empty = !message.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const content = message.trim();
    if (!content) {
      setError('请先填写反馈内容。');
      field.current?.focus();
      return;
    }
    inFlight.current = true;
    setState('sending');
    setError('');
    try {
      const result = await sendAnonymousForm({
        _subject: 'WTWIKI 网站反馈',
        _template: 'table',
        反馈内容: content,
      }, '/feedback/');
      if (result === 'activation') {
        setError('收件邮箱需要维护者确认开通，请稍后重试。');
        setState('editing');
      } else {
        setMessage('');
        setState('sent');
      }
    } catch {
      setError('未能确认邮件服务已接收反馈。内容已保留，请稍后重试。');
      setState('editing');
    } finally {
      inFlight.current = false;
    }
  }

  return <>
    <SiteHeader current="/feedback/" />
    <main className="feedback-page">
      <h1>{uiText("网站反馈")}</h1>
      {state === 'sent' ? <section className="feedback-panel">
        <p role="status"><CheckCircle2 size={20} aria-hidden="true" />{uiText(" 邮件服务已接收你的反馈。")}</p>
        <button type="button" onClick={() => { setState('editing'); requestAnimationFrame(() => field.current?.focus()); }}>{uiText("再写一条")}</button>
      </section> : <form className="feedback-panel" onSubmit={submit} aria-busy={state === 'sending'}>
        <label htmlFor="feedback-content">{uiText("反馈内容")}</label>
        <p id="feedback-note">{uiText("无需登录或填写邮箱。内容将通过 FormSubmit 匿名转发给网站维护者。")}</p>
        <textarea id="feedback-content" ref={field} aria-describedby="feedback-note" required maxLength={4000}
          placeholder={uiText("遇到了什么问题，或希望网站怎样改进？")} value={message} readOnly={state === 'sending'}
          onChange={event => { setMessage(event.target.value); setError(''); }} />
        {uiText(error && <p role="alert">{uiText(error)}</p>)}
        <div className="feedback-actions">
          <span>{uiText((empty ? 0 : message.length).toLocaleString())} / 4,000</span>
          <button className="primary-button" type="submit" disabled={empty || state === 'sending'}>
            <Send size={16} aria-hidden="true" />{uiText(state === 'sending' ? '正在发送…' : '匿名发送')}
          </button>
        </div>
      </form>}
    </main>
  </>;
}

renderSite(<StrictMode><FeedbackPage /></StrictMode>);
