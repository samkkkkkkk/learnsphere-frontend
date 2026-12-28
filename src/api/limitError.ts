import { isAxiosError } from 'axios';
import { StreamHttpError } from './chatApi';

/** 횟수 제한(429)이면 서버가 준 안내(무엇이 찼고 언제 풀리는지)를 돌려준다. 다른 오류면 null. */
export function limitMessage(err: unknown): string | null {
  const [status, detail]: [number | undefined, unknown] =
    err instanceof StreamHttpError ? [err.status, err.detail]
    : isAxiosError(err) ? [err.response?.status, err.response?.data?.detail]
    : [undefined, undefined];
  if (status !== 429) return null;
  return typeof detail === 'string' ? detail : '요청이 잠시 몰렸어요. 잠시 후 다시 시도해주세요.';
}
