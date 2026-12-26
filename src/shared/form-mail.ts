// FormSubmit's opaque recipient ID for the site's maintenance inbox.
const maintenanceEndpoint = 'https://formsubmit.co/ajax/a9372d4e5f4299b584b79980f413849c';

export function submissionResult(value: unknown): 'accepted' | 'activation' {
  const result = value as { message?: unknown; success?: unknown } | null;
  if (typeof result?.message === 'string' && /activat|confirm.*email|verif.*email/i.test(result.message))
    return 'activation';
  if (result?.success !== true && result?.success !== 'true')
    throw new Error('邮件服务未确认接收，请稍后重试。');
  return 'accepted';
}

export async function sendAnonymousForm(fields: Record<string, string>, page: '/blacklist/' | '/feedback/') {
  const response = await fetch(maintenanceEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'omit',
    referrerPolicy: 'origin',
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ ...fields, _url: window.location.origin + page }),
  });
  const body = await response.json().catch((error: unknown) => {
    // Upstream proxies may send an HTML error page. Keep cancellation and timeout errors intact.
    if (!(error instanceof SyntaxError)) throw error;
    return null;
  });
  const result = submissionResult(body);
  // An activation request can also arrive with a non-success HTTP status.
  if (!response.ok && result !== 'activation') throw new Error('邮件服务暂时无法接收，请稍后重试。');
  return result;
}
