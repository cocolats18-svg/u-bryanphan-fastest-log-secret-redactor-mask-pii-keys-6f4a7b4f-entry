# Fastest Log Secret Redactor

![entry](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/cocolats18-svg/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f-entry/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/cocolats18-svg/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f-entry/reward.svg)

Entry for the make.fun bounty [Fastest Log Secret Redactor: Mask PII & Keys](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f).

`main.ts` (Node.js 22) reads the log from the input directory and writes it
back with API keys, email addresses, and 16-digit card numbers replaced by
`[KEY]`, `[EMAIL]`, and `[CARD]`, in that order, leaving every other byte
untouched. The key and card passes run as regular expressions; the email
pass is a hand-written scanner anchored on `@`, because the email pattern's
greedy local-part run makes the regex engine backtrack through nearly every
word in the log. The file is handled as latin1 so bytes pass through
one-to-one with no UTF-8 decode/encode round trip.
