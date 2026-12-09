export default function TopBar({ reading, onReadAloud, onListen, onSmaller, onBigger, onContrast }) {
  return (
    <nav className="bar" aria-label="Helper buttons">
      <button type="button" className="btn" onClick={onReadAloud}>
        {reading ? '⏹ Stop reading' : '🔊 Read Aloud'}
      </button>
      <button type="button" className="btn" onClick={onListen}>
        🎤 Speak
      </button>
      <button type="button" className="btn ghost" aria-label="Smaller text" onClick={onSmaller}>
        A−
      </button>
      <button type="button" className="btn ghost" aria-label="Bigger text" onClick={onBigger}>
        A+
      </button>
      <button type="button" className="btn ghost" onClick={onContrast}>
        ◐ Contrast
      </button>
    </nav>
  );
}