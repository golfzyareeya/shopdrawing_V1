# ONEUP Firebase Backend Structure & Railway Setup

## 1. Firestore Collection Structure

- `users/{uid}`
  - `name`, `nameTh`, `email`, `role` (`Administrator` | `Project Manager` | `Document Controller` | `Engineer / Draftsman`), `department`, `assignedProjectIds: string[]`, `active: boolean`, `initials`
- `projects/{projectId}`
  - `code` (unique), `name`, `client`, `location`, `pmId`, `teamIds: string[]`, `constructionStartDate` (`YYYY-MM-DD`), `status` (`Planning` | `Active` | `On Hold` | `Completed` | `Archived`), `description`, `areaSqm`, `updatedAt`
- `drawings/{drawingId}`
  - `projectId`, `drawingNo`, `description`, `discipline` (`AR` | `ST` | `EE` | `SN` | `AC` | `ID` | `LA`), `zone`, `leadTimeDays`, `assignedUserId`, `reviewerId`, `priority`, `preparationStatus`, `reviewStatus`, `currentRevision`, `latestSubmittedAt`
  - Subcollection `revisions/{revisionId}` (append-only): `revisionNo`, `fileName`, `fileType`, `fileSizeKb`, `storagePath`, `uploadedById`, `uploadedAt`, `submittedAt`, `note`
  - Subcollection `reviewLogs/{logId}` (append-only): `revisionId`, `revisionNo`, `reviewerId`, `result`, `comment`, `actionAt`
- `notifications/{notificationId}`
  - `recipientId`, `projectId`, `drawingId`, `type`, `title`, `message`, `createdAt`, `read`
- `settings/system`
  - `calendarMode` (`BE` | `CE`), `disciplines`

## 2. Security Rules

- Deploy [firestore.rules](../firestore.rules) and [storage.rules](../storage.rules) via Firebase Console or Firebase CLI (`firebase deploy --only firestore:rules,storage`).
- Revision records, review logs, and uploaded drawing files are **append-only** (`update, delete: if false`).

## 3. Railway Environment Variables

Set these variables in Railway (**Variables** tab) when ready to switch from Prototype mode to live Firebase:

- `NODE_ENV=production`
- `GEMINI_API_KEY=<your-gemini-api-key>`
- `VITE_FIREBASE_API_KEY=<firebase-api-key>`
- `VITE_FIREBASE_AUTH_DOMAIN=<project-id>.firebaseapp.com`
- `VITE_FIREBASE_PROJECT_ID=<project-id>`
- `VITE_FIREBASE_STORAGE_BUCKET=<project-id>.firebasestorage.app`
- `VITE_FIREBASE_MESSAGING_SENDER_ID=<sender-id>`
- `VITE_FIREBASE_APP_ID=<app-id>`
