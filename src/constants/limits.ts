// 서버(app/schemas의 auth.py, chat.py, learning.py)와 같은 값이어야 한다
export const NICKNAME_MAX_LENGTH = 50;
export const MESSAGE_MAX_LENGTH = 2000;
export const DESCRIPTION_MAX_LENGTH = 2000;

/** 서버와 같은 방식으로 글자 수를 센다. length는 이모지 하나를 2로 센다. */
export const countChars = (text: string) => Array.from(text).length;
