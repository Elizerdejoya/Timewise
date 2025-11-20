# TimeWise — Smart Daily Planner

This small app stores daily schedules in Firebase Firestore. Features added in this version:

- Add activities with time and date (per-item date picker).
- Numeric sorting by minutes-of-day for accurate ordering.
- Filter schedules by selected date or view all dates.
- Date navigation (Prev / Next / Today) to quickly jump between days.
- Robust error handling and server timestamps.

How to run
1. Serve the folder over HTTP (don't open as `file://`). Example (PowerShell):

```powershell
cd 'C:\Users\intia\Documents\timewise'
python -m http.server 8000
# or
npx http-server -p 8000
```

Open http://localhost:8000

What the app stores in Firestore (`schedules` collection)
- activity: string
- time: string (HH:MM)
- date: string (YYYY-MM-DD)
- minutes: number (minutes since midnight for ordering)
- done: boolean
- createdAt: Firestore Timestamp (serverTimestamp)

What TimeWise currently lacks / suggested improvements
- User accounts & per-user data (Firebase Auth + security rules).
- Secure Firestore rules for production (currently dev/test rules are permissive).
- Reminders/notifications (local notifications / push messaging) with scheduling and background support.
- Recurring events (daily, weekly, monthly) and repeat rules.
- Edit task dialog (allow changing activity/time/date inline).
- Better UI: drag-and-drop to reorder, grouping by time blocks, and mobile-friendly refinements.
- Time zone handling: currently uses local date/time strings — consider storing UTC timestamps.
- Unit/integration tests for the data layer and UI.

Next steps I can help with
- Add Firebase Authentication and lock each user's schedules to their account.
- Add edit functionality and an "edit" button on each item.
- Add reminders using browser Notifications + setTimeout / service worker + FCM.
- Improve UX for mobile and accessibility.

If you'd like, tell me which enhancement to implement next and I'll add it.
