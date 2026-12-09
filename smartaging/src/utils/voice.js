const EMOJI = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu;
let readSeq = 0;

export function stopSpeech(setReading) {
  readSeq++;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  setReading?.(false);
}

export function speak(text, notify, setReading) {
  if (!('speechSynthesis' in window)) return notify?.('Speaking is not supported in this browser.');
  stopSpeech(setReading);
  const u = new SpeechSynthesisUtterance(text.replace(EMOJI, ''));
  u.lang = 'en-IN';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

export function readAloud(reading, setReading, notify) {
  if (!('speechSynthesis' in window)) return notify?.('Speaking is not supported in this browser.');
  if (reading) return stopSpeech(setReading);

  const text = (document.querySelector('.dialog') || document.querySelector('main'))?.innerText.replace(EMOJI, '') || '';
  const parts = (text.match(/[^.!?\n]+[.!?]*/g) || []).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return notify?.('Nothing to read on this page.');

  stopSpeech(setReading);
  const id = ++readSeq;
  setReading(true);

  parts.forEach((part, idx) => {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = 'en-IN';
    u.rate = 0.9;
    if (idx === parts.length - 1) u.onend = u.onerror = () => { if (id === readSeq) setReading(false); };
    window.speechSynthesis.speak(u);
  });
}

export function listen(notify, onSpeak) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return notify?.('Voice input needs Chrome, Edge or Safari.');

  const rec = new Rec();
  rec.lang = 'en-IN';
  rec.onstart = () => notify?.('🎤 Listening…');
  rec.onerror = () => notify?.('Could not hear you. Try again.');
  rec.onresult = (e) => {
    const said = e.results[0][0].transcript.toLowerCase();
    notify?.(`You said: “${said}”`);
    const compact = said.replace(/[\s-]/g, '');
    const match = [...document.querySelectorAll('[data-say]')].find((b) =>
      (b.dataset.say || '').split(' ').some((w) => said.includes(w) || compact.includes(w))
    );
    if (match) match.click();
    else onSpeak?.('Sorry, I did not understand.');
  };
  rec.start();
}