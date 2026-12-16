import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// Fastest log secret redactor.
//
// The brief defines three passes, in order:
//   1. /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g            -> [KEY]
//   2. /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g -> [EMAIL]
//   3. /\b(?:\d{4}[- ]?){3}\d{4}\b/g               -> [CARD]
//
// Passes 1 and 3 run as the regular expressions themselves (with
// [\w-] spelling out the same class as [A-Za-z0-9_-] in pass 1):
// V8's regex engine scans for them far faster than JavaScript can.
//
// Pass 2 cannot. Its pattern starts with a greedy run of characters
// that make up most of a log line, so at almost every position the
// engine consumes a whole word, fails to find '@', and backtracks
// through it one character at a time. On the practice log that one
// replace costs roughly twenty times the other two passes together.
// So pass 2 is done by hand, anchored on '@' (found with the native
// indexOf scan), reproducing the regex's leftmost-match semantics
// exactly:
//
//   * A match's local part is a run of [A-Za-z0-9._%+-] immediately
//     before an '@'. Backtracking the greedy local run can never
//     help (the character after any shorter prefix is a local-part
//     character, not '@'), so for a given '@' the match, if any,
//     starts at the beginning of that run -- or at the resume
//     position after the previous match, when that falls inside
//     the run (e.g. the ".x" of a@b.com.x@y.org).
//   * The domain part [A-Za-z0-9.-]+ is greedy and then gives back
//     characters until a dot followed by at least two letters can
//     end the match, so the winning dot is the rightmost dot in
//     the domain run that has two letters after it and at least
//     one domain character before it; the match then extends over
//     the whole run of letters after that dot.
//   * If an '@' yields no match (empty local part, or no such dot),
//     no match can start at or before it that uses a later '@'
//     without also being found from that later '@', so the search
//     simply moves on to the next '@'. After a match, the search
//     resumes right after it, as a global replace does.
//
// The file is read and written as latin1: every character the
// patterns name is ASCII, non-ASCII bytes are all >= 0x80 and so
// are never part of a match and never word characters, and latin1
// maps bytes to code points one-to-one, so the output bytes are
// exactly the input bytes with the matches replaced -- with no
// UTF-8 decode/encode of the whole log in between.

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const files = readdirSync(inDir);
const name = files.find((f) => f.endsWith('.in')) || files[0];

let text = readFileSync(inDir + '/' + name, 'latin1');

// Pass 1: API keys.
text = text.replace(/(?:sk_|pk_|mfk_)[\w-]{12,}/g, '[KEY]');

// Pass 2: email addresses, by hand as described above.
const isLocal = new Uint8Array(256);
const isDomain = new Uint8Array(256);
const isLetter = new Uint8Array(256);
for (let c = 48; c <= 57; c++) isLocal[c] = isDomain[c] = 1; // 0-9
for (let c = 65; c <= 90; c++) isLocal[c] = isDomain[c] = isLetter[c] = 1; // A-Z
for (let c = 97; c <= 122; c++) isLocal[c] = isDomain[c] = isLetter[c] = 1; // a-z
for (const c of [46, 95, 37, 43, 45]) isLocal[c] = 1; // . _ % + -
isDomain[46] = isDomain[45] = 1; // . -

{
  const n = text.length;
  let parts = null;
  let last = 0; // start of the not-yet-copied stretch
  let pos = 0; // search resumes here (end of the previous match)
  for (;;) {
    const at = text.indexOf('@', pos);
    if (at < 0) break;
    // Local part: the run of local characters ending at the '@',
    // not reaching back before the resume position.
    let start = at;
    while (start > pos && isLocal[text.charCodeAt(start - 1)]) start--;
    if (start === at) {
      pos = at + 1;
      continue;
    }
    // Domain run after the '@'.
    let runEnd = at + 1;
    while (runEnd < n && isDomain[text.charCodeAt(runEnd)]) runEnd++;
    // Rightmost dot in the run with a domain character before it
    // (dot index >= at + 2) and at least two letters after it.
    let end = -1;
    for (let p = runEnd - 1; p > at + 1; p--) {
      if (
        text.charCodeAt(p) === 46 && // '.'
        p + 2 < n &&
        isLetter[text.charCodeAt(p + 1)] &&
        isLetter[text.charCodeAt(p + 2)]
      ) {
        end = p + 3;
        while (end < n && isLetter[text.charCodeAt(end)]) end++;
        break;
      }
    }
    if (end < 0) {
      pos = at + 1;
      continue;
    }
    if (parts === null) parts = [];
    parts.push(text.slice(last, start), '[EMAIL]');
    last = end;
    pos = end;
  }
  if (parts !== null) {
    parts.push(text.slice(last));
    text = parts.join('');
  }
}

// Pass 3: card numbers.
text = text.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');

const outPath = outDir + '/' + name.replace(/\.in$/, '') + '.out';
try {
  writeFileSync(outPath, text, 'latin1');
} catch {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, text, 'latin1');
}
