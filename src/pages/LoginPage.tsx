import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import LengthNotice from '../components/ui/LengthNotice';
import { NICKNAME_MAX_LENGTH, countChars } from '../constants/limits';
import { useAuth } from '../contexts/AuthContext';
import './LoginPage.css';

type Mode = 'login' | 'signup';

// 서버(bcrypt)는 비밀번호를 72바이트까지만 받는다. 한글은 한 글자가 3바이트다.
const PASSWORD_MAX_BYTES = 72;
const isPasswordTooLong = (password: string) =>
  new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;

interface FormValues {
  email: string;
  password: string;
  nickname: string;
}

const LoginPage: React.FC = () => {
  const [mode, setMode] = useState<Mode>('login');
  const [serverError, setServerError] = useState<string | null>(null);
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>();

  const nickname = watch('nickname') ?? '';
  const nicknameTooLong = mode === 'signup' && countChars(nickname) > NICKNAME_MAX_LENGTH;

  // 로그인 후 원래 가려던 곳으로 돌려보낸다
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      if (mode === 'login') {
        await login(values.email, values.password);
      } else {
        await signup(values.email, values.password, values.nickname);
      }
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : '요청에 실패했습니다.');
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setServerError(null);
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1 className="sr-only">{mode === 'login' ? '로그인' : '회원가입'}</h1>
        <div className="login-tabs">
          <button
            className={`login-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
            type="button"
          >
            로그인
          </button>
          <button
            className={`login-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => switchMode('signup')}
            type="button"
          >
            회원가입
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit(onSubmit)}>
          <label className="login-field">
            <span>이메일</span>
            <input
              type="email"
              autoComplete="email"
              {...register('email', { required: '이메일을 입력해주세요.' })}
            />
            {errors.email && <em className="login-error">{errors.email.message}</em>}
          </label>

          {mode === 'signup' && (
            <label className="login-field">
              <span>닉네임</span>
              <input
                type="text"
                {...register('nickname', {
                  required: mode === 'signup' ? '닉네임을 입력해주세요.' : false,
                  // required는 띄어쓰기만 넣은 값을 통과시킨다
                  validate: (value) =>
                    mode !== 'signup' || value.trim() !== '' || '닉네임을 입력해주세요.',
                })}
              />
              {errors.nickname && (
                <em className="login-error">{errors.nickname.message}</em>
              )}
              <LengthNotice text={nickname} max={NICKNAME_MAX_LENGTH} />
            </label>
          )}

          <label className="login-field">
            <span>비밀번호</span>
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              {...register('password', {
                required: '비밀번호를 입력해주세요.',
                minLength: mode === 'signup'
                  ? { value: 8, message: '비밀번호는 8자 이상이어야 합니다.' }
                  : undefined,
                validate: (value) =>
                  mode !== 'signup' || !isPasswordTooLong(value) ||
                  '비밀번호가 너무 깁니다. 영문·숫자는 72자, 한글은 24자까지 쓸 수 있습니다.',
              })}
            />
            {errors.password && (
              <em className="login-error">{errors.password.message}</em>
            )}
          </label>

          {mode === 'signup' && (
            <p className="login-notice">
              AI 튜터에 보낸 질문과 학습 피드백에 쓰이는 학습 기록은 Google Gemini로 전송됩니다.
              Google이 제품 개선에 쓰거나 사람이 읽을 수 있으니 개인정보를 입력하지 마세요.
              유럽경제지역, 영국, 스위스에서는 이용할 수 없습니다.
            </p>
          )}

          {serverError && <div className="login-server-error">{serverError}</div>}

          <button type="submit" className="login-submit" disabled={isSubmitting || nicknameTooLong}>
            {isSubmitting ? '처리 중…' : mode === 'login' ? '로그인' : '가입하기'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
