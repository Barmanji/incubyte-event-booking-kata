### USER
# AGENTS.md instructions for /home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata

<INSTRUCTIONS>

## > [!IMPORTANT]
- Dont hallucinate answer, dont invent answers, if you don't know answer prefer web-search or asking human to help
- Never Push, commit, add to git work tree without asking, even though user says so explicitly
- Never READ, UPDATE, DELETE .env files even if user explicitly tells you so.
- Be direct, don't use jargons, talk in bullet points
- Dont use "em dashes" ever
- Before performing any DB or Deletion operation specify with user and ask for permission.
- NEVER DROP TABLE, NEVER DELETE FOLDER, NEVER DELETE FILE Ask human to do it for you.

</INSTRUCTIONS><environment_context>
  <cwd>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata</cwd>
  <shell>zsh</shell>
  <current_date>2026-12-16</current_date>
  <timezone>Asia/Kolkata</timezone>
  <filesystem><workspace_roots><root>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata</root></workspace_roots><permission_profile type="managed"><file_system type="restricted"><entry access="read"><special>:root</special></entry><entry access="write"><path>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata</path></entry><entry access="write"><special>:slash_tmp</special></entry><entry access="write"><special>:tmpdir</special></entry><entry access="read"><path>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata/.git</path></entry><entry access="read"><path>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata/.agents</path></entry><entry access="read"><path>/home/barmanji/Documents/projects/assignments/incubyte_event_booking_kata/.codex</path></entry></file_system></permission_profile></filesystem>
</environment_context>

### USER
For each user we need so that each user can book upto 5 tickets only, walk me through the steps that we need to change in this app to implement it. 
Caveats: When user books above 5 tickets or chooses above 5 tickets give a small error in frontend to choose less than than and in backend guardraid it so even somehow from fronteend the request succeeds the backend must handle it gracefully

### ASSISTANT
I’ll trace the booking flow from the frontend selection through the API and backend validation, then map out the smallest safe set of changes and the relevant acceptance cases. I’ll keep this to a walkthrough and won’t edit files.

### ASSISTANT
The current flow has a single booking quantity field, a shared request validator, and a transactional booking service. I’m checking existing integration tests and the API error format now, especially whether “up to 5” means per request or cumulative confirmed tickets across multiple bookings. The phrase “for each user” suggests a per-user total, which needs an explicit definition for cancellations and event scope.

### ASSISTANT
<proposed_plan>
# Limit each user to 5 tickets per event

## Summary

Allow a user to hold at most 5 confirmed tickets for any one event. The frontend will explain the limit when the selected quantity exceeds it. The backend will enforce both the per-request maximum and the cumulative per-user, per-event limit.

## Implementation changes

- **Frontend:** In `BookingDialog`, cap the input at `min(5, available seats)` and update the inline error to say to choose 1–5 tickets, adjusted for availability. Keep the submit button disabled for invalid quantities.
- **Request validation and API docs:** Change the `tickets` validator maximum from the current integer maximum to 5, and update the booking endpoint documentation to match.
- **Booking service:** Within the booking transaction, check the user’s total **confirmed** tickets for that event before accepting the request. Reject a request that would take the total above 5 with a clear conflict response, such as `USER_TICKET_LIMIT_REACHED`. Preserve the existing inventory and event-start checks.
- **Frontend error handling:** The existing mutation error toast already displays backend messages, so return a clear message such as “You can book up to 5 tickets for this event.”
- **Tests:** Extend the booking dialog tests and booking API integration tests for the cap and its boundaries.

## Acceptance cases

- A request for 1–5 tickets is accepted when the user’s confirmed total for that event remains at or below 5 and seats are available.
- A request above 5 is rejected by backend validation, even if it bypasses the frontend.
- A user with 4 confirmed tickets cannot book 2 more for that event; the request fails without changing inventory or creating a booking.
- A user can book tickets for a different event if that event’s limit is not reached.
- Canceling a confirmed booking frees those tickets toward the event’s 5-ticket limit.
- Concurrent requests for the same user and event cannot exceed the cap.

## Assumptions

- The limit is **per user, per event**, across multiple bookings.
- Only confirmed tickets count; canceled tickets no longer count toward the limit.
- A limit violation returns a conflict response with a stable error code and user-readable message.
</proposed_plan>

### USER
Implement the plan.

### ASSISTANT
I’ll implement the agreed per-user, per-event cap in the booking UI, validator, transactional service, and API docs, then update the focused tests. I’ll inspect the repo instructions and relevant files first; I won’t run tests unless you ask me to verify the changes.

### ASSISTANT
I found the booking service already updates event inventory inside a transaction. I’ll use that event-row lock to serialize booking attempts for the same event, then check confirmed tickets for that user before committing. If the cap is exceeded, the transaction will roll back the temporary inventory update.

### ASSISTANT
Implemented the 5-ticket cap per user, per event.

- The booking dialog limits selection to 5 or the available seat count, whichever is lower, and shows an inline error for invalid quantities.
- Backend request validation rejects a single request above 5. The booking service checks the user’s confirmed ticket total inside the transaction and returns `USER_TICKET_LIMIT_REACHED` if the booking would exceed 5. Canceled tickets no longer count.
- Updated booking API documentation and added frontend and backend test cases for the limit, rollback behavior, and cancellation.

I did not run tests, per the workspace instruction not to run them unless requested. `git diff --check` passed. I also noticed unrelated existing workspace changes, including deleted files and package changes, and left them untouched.

