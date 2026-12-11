# Apple HIG: Feedback

**Sources (read 2026-12-11):**
- https://developer.apple.com/design/human-interface-guidelines/feedback

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Make all feedback accessible: use more than one channel (text, colour/shape, sound, haptics) so people get it whatever their settings.
- Integrate status feedback into the interface, near the items it describes, so people get it without extra action.
- Use alerts only for important, actionable information; overused alerts lose impact.
- Warn people before an action can cause unexpected, irreversible loss of data; don't warn when data loss is the expected result of a normal action.
- Confirm that significant actions or tasks completed.
- Show people when a command can't be carried out, and help them understand why.

## Project rule (BoardSnap)
Status line under the image for each stage ("Finding the board…", "Reading text… 42 %") with timings; confirm dialog only for Delete scan and Reset app data; toast + status line after Save/Export; disabled buttons say why ("Loading OpenCV… 3.5 MB").
