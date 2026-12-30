import api from './axios';
import { NICKNAME_MAX_LENGTH } from '../constants/limits';

export interface User {
  id: number;
  email: string;
  nickname: string;
  created_at?: string;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
}

// 입력값이 규칙에 맞지 않을 때(422) 항목별로 보여줄 안내
const INVALID_FIELD_MESSAGES: Record<string, string> = {
  email: '사용할 수 없는 이메일 주소입니다. 주소를 다시 확인해주세요.',
  nickname: `닉네임은 1자부터 ${NICKNAME_MAX_LENGTH}자까지 쓸 수 있습니다.`,
  password: '비밀번호 길이를 확인해주세요.',
};

// 서버가 준 한국어 에러 메시지를 그대로 화면에 쓰기 위해 detail을 꺼낸다.
// 422의 detail은 영어 설명이 담긴 배열이라, 어느 항목이 틀렸는지만 읽어 우리 문구로 바꾼다.
function toMessage(error: unknown, fallback: string): Error {
  const detail = (error as { response?: { data?: { detail?: unknown } } })
    ?.response?.data?.detail;
  if (typeof detail === 'string') return new Error(detail);
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item: { loc?: unknown[] }) => INVALID_FIELD_MESSAGES[String(item?.loc?.at(-1))])
      .filter(Boolean);
    if (messages.length > 0) return new Error([...new Set(messages)].join(' '));
  }
  return new Error(fallback);
}

export const signup = async (
  email: string,
  password: string,
  nickname: string,
): Promise<string> => {
  try {
    const response = await api.post<TokenResponse>('/api/v1/auth/signup', {
      email,
      password,
      nickname,
    });
    return response.data.access_token;
  } catch (error) {
    throw toMessage(error, '회원가입에 실패했습니다.');
  }
};

export const login = async (email: string, password: string): Promise<string> => {
  try {
    const response = await api.post<TokenResponse>('/api/v1/auth/login', {
      email,
      password,
    });
    return response.data.access_token;
  } catch (error) {
    throw toMessage(error, '로그인에 실패했습니다.');
  }
};

export const fetchMe = async (): Promise<User> => {
  const response = await api.get<User>('/api/v1/auth/me');
  return response.data;
};
