# eval-analyst: knowledge notes
Test set and evaluation.

## Notes
Report real and synthetic separately; never call synthetic results real. Failure explanations are written after looking at the images (eval/failures.json).

## Sources
- [Word error rate (Wikipedia)](https://en.wikipedia.org/wiki/Word_error_rate)
- [Levenshtein distance (Wikipedia)](https://en.wikipedia.org/wiki/Levenshtein_distance)
- [Google Fonts repository (OFL fonts for synthetic data)](https://github.com/google/fonts)

## Runnable example
```bash
LIMIT=3 node eval/run-eval.mjs
```
