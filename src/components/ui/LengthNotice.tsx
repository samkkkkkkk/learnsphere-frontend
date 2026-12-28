import { countChars } from '../../constants/limits';
import './LengthNotice.css';

type Props = { text: string; max: number; className?: string };

/** 글자 수가 제한을 넘었을 때만 보이는 안내. 붙여넣은 글을 말없이 자르지 않기 위해 쓴다. */
export default function LengthNotice({ text, max, className = '' }: Props) {
  const count = countChars(text);
  if (count <= max) return null;
  return (
    <p className={`length-notice ${className}`.trim()} role="alert">
      {max.toLocaleString()}자까지 입력할 수 있습니다. (현재 {count.toLocaleString()}자)
    </p>
  );
}
