# Browser matrix (manual verification)

Record only what was actually observed. Mark everything else "not tested".
The interview is turn-based: type answers when recognition is unavailable.

| Browser / OS | Recognition en | Recognition fr | Voice available | Restart after pause | Echo issue | Typed fallback shown |
|---|---|---|---|---|---|---|
| Edge / Windows 11 | not tested | observed working (dictation produced text) | not tested | not tested | not tested | not tested |
| Chrome / Windows 11 | not tested | not tested | not tested | not tested | not tested | not tested |
| Firefox / desktop | not tested | not tested | not tested | not tested | not tested | not tested |
| Mobile browser | not tested | not tested | not tested | not tested | not tested | not tested |

## Notes

- Observed on 24 November 2026, Edge on Windows 11: French dictation wrote the spoken answer into the
  transcript field, but the browser reported `network` from its remote speech service intermittently.
- "Reprendre l'écoute" now restarts the same recognition instance and keeps the reviewed transcript.
- A transient `network` error is tolerated once before the message is shown.
- Headphones are recommended; recognition is stopped while the question is read aloud.
