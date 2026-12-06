// Konduktörens röst i högtalaren. Spelet säger vad som ska sägas med en nyckel, och varje nyckel sägs
// en gång. En replik kan vänta en stund (delay), och den kan ha en replik till som sägs senare (then):
// vid ankomsten först var tåget är, och när alla lags svar har visats vilka som hade rätt. Den senare
// repliken sägs bara om spelet står kvar där: har något annat sagts, eller ska inget sägas längre, tiger den.

// sayNow(player, text) talar. timer är setTimeout, utbytbar i tester.
export function voice(sayNow, { timer = setTimeout } = {}) {
  let last = '';
  let pending = null; // nyckeln för den replik som har en till på väg
  const after = (ms, fn) => { if (ms > 0) timer(fn, ms)?.unref?.(); else fn(); };
  return function speak(say) {
    if (!say) { pending = null; return; }
    if (say.key === last) return;
    last = say.key;
    pending = say.then?.text ? say.key : null;
    after(say.delay ?? 0, () => sayNow(say.player, say.text));
    if (pending) after(say.then.delay, () => { if (pending === say.key) sayNow(say.player, say.then.text); });
  };
}
