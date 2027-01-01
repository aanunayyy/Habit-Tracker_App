# Cadence Security Specification

## 1. Data Invariants
- Every user document and subcollection document under `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId` AND whose document `ownerId == request.auth.uid`.
- No user can read, list, create, update, or delete another user's profile, tasks, workouts, meals, check-ins, reminders, or notifications.
- `ownerId` and `createdAt` are immutable on all updates; `createdAt` and `updatedAt` must equal `request.time`.
- All document IDs match `^[a-zA-Z0-9_\-]+$` (and `dateId` on `dailyCheckIns` matches `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`).
- All strings have strict max lengths, enums are allowlisted, numeric goals/counts have sane non-negative bounds, and arrays (`completedTaskIds` <= 100, `days` <= 7) are strictly bounded and type-checked.

## 2. Adversarial "Dirty Dozen" Test Payloads
1. **Cross-user read**: Authenticated User B attempts `GET /users/userA/tasks/t1` -> DENIED.
2. **Cross-user list**: Authenticated User B attempts `LIST /users/userA/meals` -> DENIED.
3. **Owner spoofing on create**: User A creates `/users/userA/tasks/t1` with `ownerId: "userB"` -> DENIED.
4. **Shadow field injection on create**: User A creates `/users/userA/tasks/t1` adding `isAdmin: true` -> DENIED (`hasOnly`).
5. **Shadow field injection on update**: User A updates `/users/userA` adding `vipTier: "max"` -> DENIED (`affectedKeys().hasOnly`).
6. **Email unverified spoofing**: User A with `email_verified: false` writes `/users/userA/workouts/w1` -> DENIED.
7. **Timestamp forgery**: User A creates `/users/userA/meals/m1` with a client-side `createdAt` timestamp != `request.time` -> DENIED.
8. **ID poisoning**: User A writes `/users/userA/tasks/invalid$id!with*badchars` -> DENIED (`isValidId`).
9. **Value poisoning on update**: User A updates `calorieGoal` to `-500` or string `"lots"` -> DENIED (`isValidUserProfile`).
10. **Unbounded array abuse**: User A updates `dailyCheckIns/2027-01-01` with 150 `completedTaskIds` -> DENIED (`size() <= 100`).
11. **Invalid enum state**: User A creates a `Reminder` with `section: "unknown"` -> DENIED.
12. **Immutable owner mutation**: User A updates `tasks/t1` changing `ownerId` from `userA` to `userB` -> DENIED.
