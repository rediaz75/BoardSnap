# Worked example: the five states of the Scan screen, with microcopy

Follows HIG Feedback (status close to the item it describes, alerts only for important and actionable things, confirm completed significant actions, explain why a command can't run). Also follows HIG Accessibility (more than colour alone; 44 pt targets).

| State | What shows | Microcopy (exact) | Primary action |
|---|---|---|---|
| **Empty** | Big drop zone over the content area; glass bottom bar | "Photograph a whiteboard or choose a photo." | **Take photo** (file picker on laptops) |
| **Loading** | Image dimmed; status line under it with a stage + timing; buttons disabled *with a reason* | "Loading OpenCV… (first visit only, ~3.5 MB)" → "Finding the board… 48 ms" → "Reading text… 42 %" | none (Cancel stays enabled) |
| **Success** | Flattened image + before/after toggle; corner handles; text panel | "Board found. Drag a corner to adjust." · after export: "Saved boardsnap-2026-12-11.docx" (toast + status line) | **Read text** → **Export** |
| **Error** | Inline message near the image (not an alert), icon + text, never colour alone | "Couldn't find the board's edges. Drag the four corners onto the board's corners." · camera: "Camera blocked. Allow it in the browser's site settings, or choose a photo instead." | **Choose photo** / manual corners |
| **Offline** | Small badge in the top bar | "Offline: everything still works on this device." | unchanged |

**Alerts** are used only for the two destructive actions: *Delete scan* ("Delete this scan? This can't be undone.") and *Reset app data* ("Delete all scans and settings on this device?"). Each alert has the destructive button labelled with the verb ("Delete", "Reset") and a **Cancel** button.

Why these choices: each error says what happened and what to do next. Progress appears where the user is already looking. Nothing relies on red/green alone. No alert appears for an expected result.
