import { randomUUID } from 'node:crypto';
export const API_URL = 'https://inspecconsultas.com.br/api/v1/consultas/2134/execute';
export const CUSTOMER_API_URL = 'https://inspecconsultas.com.br/api/v1/consultas/3342/execute';
export function normalizePlate(value, kind) {
    if (typeof value !== 'string' || value.length > 32)
        throw Error('INVALID_PLATE');
    const plate = value.trim().toUpperCase().replace(/[\s-]/g, '');
    if (kind === 'old' && /^[A-Z]{3}[0-9]{4}$/.test(plate))
        return plate;
    if (kind === 'mercosul' && /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plate))
        return plate;
    throw Error('INVALID_PLATE');
}
export function isUuid(value) {
    return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function uuid() { return randomUUID(); }
export class UpstreamError extends Error {
    kind;
    status;
    constructor(kind, status) {
        super(kind);
        this.kind = kind;
        this.status = status;
    }
}
/** Consulta única: nenhum retry automático, nenhum armazenamento do retorno. */
export async function upstreamQuery(args) {
    const { plate, token, key, timeout, fetchImpl = fetch } = args;
    let response;
    const signal = AbortSignal.timeout(timeout);
    try {
        response = await fetchImpl(args.endpoint === 3233 ? CUSTOMER_API_URL : API_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': key },
            body: JSON.stringify({ placa: plate }),
            signal,
            redirect: 'error',
            cache: 'no-store',
        });
    }
    catch (e) {
        throw new UpstreamError(signal.aborted || (e instanceof Error && ['TimeoutError', 'AbortError'].includes(e.name)) ? 'timeout' : 'connection');
    }
    // Sem contrato de polling para HTTP 202: nunca emitir PDF de um job pendente.
    if (response.status === 202)
        throw new UpstreamError('upstream_pending', 202);
    if (!response.ok)
        throw new UpstreamError(response.status >= 500 ? 'http_500' : 'http_error', response.status);
    if (!response.body)
        throw new UpstreamError('invalid_json');
    // Limite de memória antes de consumir o corpo inteiro, inclusive em resposta maliciosa.
    const limit = 16 * 1024 * 1024;
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            length += value.byteLength;
            if (length > limit)
                throw new UpstreamError('invalid_json');
            chunks.push(value);
        }
    }
    catch (e) {
        await reader.cancel().catch(() => { });
        if (e instanceof UpstreamError)
            throw e;
        throw new UpstreamError(signal.aborted || (e instanceof Error && ['TimeoutError', 'AbortError'].includes(e.name)) ? 'timeout' : 'connection');
    }
    let data;
    try {
        data = JSON.parse(Buffer.concat(chunks.map(chunk => Buffer.from(chunk)), length).toString('utf8'));
    }
    catch {
        throw new UpstreamError('invalid_json');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data))
        throw new UpstreamError('invalid_json');
    // Verificacoes conservadoras apenas no nivel superior; o contrato completo do
    // pacote 2134 ainda precisa ser confirmado com a plataforma INSPEC.
    const obj = data;
    if (Object.keys(obj).length === 0)
        throw new UpstreamError('invalid_json');
    const state = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : '';
    if (['pending', 'processing', 'queued', 'pendente', 'processando', 'em processamento'].includes(state))
        throw new UpstreamError('upstream_pending');
    if (['error', 'failed', 'failure', 'erro', 'falhou', 'cancelled', 'cancelado'].includes(state) || obj.success === false || obj.sucesso === false || obj.ok === false || Boolean(obj.error) || Boolean(obj.erro))
        throw new UpstreamError('upstream_rejected');
    const nested = obj.data;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        const d = nested;
        const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
        if (['pending', 'processing', 'queued', 'pendente', 'processando', 'em processamento'].includes(st))
            throw new UpstreamError('upstream_pending');
        if (['error', 'failed', 'failure', 'erro', 'falhou', 'cancelled', 'cancelado'].includes(st) || d.success === false || d.sucesso === false || d.ok === false)
            throw new UpstreamError('upstream_rejected');
    }
    return obj;
}
