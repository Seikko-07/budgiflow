// Preview-only: simulates a student speaking for a moment.
export function listen(onLevel: (n: number) => void) {
  let end: (k: boolean) => void = () => {};
  const result = new Promise<string | null>((resolve) => {
    const beat = setInterval(() => onLevel(0.25 + Math.random() * 0.75), 110);
    end = (keep) => { clearInterval(beat); clearTimeout(auto); onLevel(0); resolve(keep ? 'demo' : null); };
    const auto = setTimeout(() => end(true), 2600);
  });
  return { result, finish: () => end(true), cancel: () => end(false) };
}
