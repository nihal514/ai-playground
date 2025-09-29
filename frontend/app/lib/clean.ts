export function cleanLLMArtifacts(input: string): string {
  let t = input;

  t = t.replace(/\*{1,3}([A-Za-z][A-Za-z\s\-:]+)\1/gi, (_m, g1) => `**${g1.trim()}**`);
  t = t.replace(/\b([A-Za-z][\w\-']{0,40})\b(?:\s+\1\b)+/gi, '$1');
  t = t.replace(/\b([A-Za-z]{2,})-([A-Za-z]{2,})-\2\b/gi, (_m, a, b) => `${a}-${b}`);
  t = t.replace(/([,.;:!?])\s*\1+/g, '$1')
       .replace(/\s+([,.;:!?])/g, '$1')
       .replace(/\(\s+/g, '(')
       .replace(/\s+\)/g, ')');
  t = t.replace(/\b(\d)\1\.\.?/g, '$1.').replace(/\b(\d)\.\.+/g, '$1.');
  t = t.replace(/(\n|\r)\s*\.\s*(\n|\r)/g, '\n\n').replace(/\n{3,}/g, '\n\n');

  return t.trim();
}
