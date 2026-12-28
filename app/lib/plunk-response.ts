/** Interpret Plunk's send acknowledgement without logging recipient data or raw provider bodies. */
export class PlunkSendError extends Error {
  constructor(message: string, public readonly statusCode?: number) {
    super(message);
    this.name = 'PlunkSendError';
  }
}

function safeIdentifier(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,100}$/.test(value) ? value : undefined;
}

export async function parsePlunkSendResponse(response: Response, expectedRecipients: number): Promise<{ id: string }> {
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { code?: unknown; requestId?: unknown; error?: { code?: unknown; requestId?: unknown } } | null;
    const code = safeIdentifier(payload?.code ?? payload?.error?.code);
    const requestId = safeIdentifier(payload?.requestId ?? payload?.error?.requestId ?? response.headers.get('x-request-id'));
    const hint = response.status === 401 ? 'Verifica la clave secreta de Plunk.'
      : response.status === 403 ? 'Verifica permisos, cuenta y dominio remitente en Plunk.'
      : response.status === 400 || response.status === 422 ? 'Verifica el remitente y los datos del correo.'
      : response.status === 429 ? 'Límite de envíos de Plunk; intenta más tarde.'
      : 'Consulta la actividad del proveedor antes de reenviar.';
    throw new PlunkSendError(
      `Plunk rechazó el correo (HTTP ${response.status}${code ? `, ${code}` : ''}${requestId ? `, ref. ${requestId}` : ''}). ${hint}`,
      response.status,
    );
  }

  const result = await response.json().catch(() => null) as { success?: boolean; data?: { emails?: Array<{ email?: unknown; status?: unknown }> } } | null;
  const emails = result?.data?.emails;
  if (!result?.success || !Array.isArray(emails) || emails.length !== expectedRecipients || expectedRecipients < 1 ||
      !emails.every(email => email?.status === 'queued' && typeof email.email === 'string' && email.email.trim())) {
    throw new PlunkSendError('Plunk no confirmó que todos los correos quedaron en cola. Revisa su actividad antes de reenviar.');
  }
  return { id: emails[0].email as string };
}
