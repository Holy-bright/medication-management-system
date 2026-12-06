# Demo script (6 minutes)

Record the screen with a tool such as OBS or the screen recorder built into your system. Use the live site, not localhost. Sign in before you start, and keep one second tab open on the admin account. Speak slowly.

## 0:00 to 0:45 Problem and goal

Say: In a hospital, nurses give medicines to many patients on fixed times. Missed or doubled doses are a common and preventable cause of harm. This project supports UN Sustainable Development Goal 3, Good Health and Well-being. MedTrack gives nurses one clear schedule and warns the charge nurse when a dose is missed.

Show: the login page with the SDG line.

## 0:45 to 2:15 Nurse flow

1. Sign in as the demo nurse.
2. Show Today's schedule. Point at the four counters and the three time slots.
3. Explain the states: Given, Due now, Pending, Missed. Each has a text label, not only a colour.
4. Open the Ward filter and a status counter. Reload the page to show the filters are remembered.
5. Click Mark as given on a due dose, add a note, and confirm. Show the green message and the counter change.

## 2:15 to 3:15 The safety rules

1. Try to record the same dose again, or record it from the second tab. Show the 409 message that names who gave it and when.
2. Try a dose in a later slot. Show the "Too early" message.
3. If a morning dose is missed, record the afternoon dose and show the alert about the skipped dose.

## 3:15 to 4:15 Patients

1. Open Patients. Search by name, filter by ward, and move to the next page.
2. Open one patient and show the active prescriptions.
3. Say: A nurse only sees patients assigned to them. Another nurse's patient gives a 404.

## 4:15 to 5:15 Charge nurse and the advanced feature

1. Sign in as admin.
2. Open Missed dose alerts. Show the list grouped by ward and the date picker.
3. Say: A dose is missed when its window ends with no record. The server works this out from the clock, so no scheduled job is needed.
4. Open Manage patients. Add a patient and assign a nurse. Open the patient and add a prescription. Show the duplicate medicine guard by adding the same medicine again.

## 5:15 to 6:00 Code and tests

1. Show the repository and the folder structure briefly.
2. Run the unit tests and the end to end tests in the terminal and show the passing counts.
3. Mention the unique key that blocks double recording, the role guards, and the pull request history.
4. Close: The app is live at the address in the README. Thank you.

## Questions you may get

- Why are statuses calculated and not stored? They stay correct without a nightly job and cannot become stale.
- How do you stop two nurses recording the same dose? A unique key on prescription, date, and slot. The second request gets a 409.
- Why 404 and not 403 for another nurse's patient? A 403 would confirm that the patient exists.
- What would you add next? Email or SMS reminders, a weekly view, and a medication history report.
