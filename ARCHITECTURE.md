# QuickSkill --- Technical Architecture Document

**Document status:** Proposed architecture for development\
**Product:** QuickSkill\
**Application type:** Responsive web application\
**Frontend foundation:** React + Vite (reported as installed)\
**Backend:** Planned; not yet implemented\
**Database:** MongoDB planned; not yet connected\
**Last updated:** 12 December 2026

> **Implementation-status note:** This document distinguishes the
> reported current state from the proposed target architecture. React
> and Vite are reported as installed. The backend, authentication,
> database integration, APIs, and production deployment are not reported
> as implemented. Verify the repository before treating any dependency
> or module as installed.

------------------------------------------------------------------------

## 1. Architecture overview

QuickSkill is planned as a full-stack JavaScript application using a
React frontend and a Node.js/Express backend connected to MongoDB.

The architecture should support: - Student profiles and skill data. -
Discovery and complementary skill matching. - Exchange request
workflows. - Messaging and notifications. - Session coordination. -
Favorites and reviews.

The system should be developed incrementally. The frontend should first
be implemented against approved Google Stitch designs and temporary mock
data. Backend services and database integration should follow as
separate phases.

### 1.1 High-level architecture

``` text
┌──────────────────────────────────────────────┐
│                 Web Browser                  │
│                                              │
│  React + Vite                                │
│  Pages / Components / Context / Router       │
│  API service layer (Axios)                   │
└──────────────────────┬───────────────────────┘
                       │ HTTPS / JSON
                       │ REST API
┌──────────────────────▼───────────────────────┐
│              Node.js + Express               │
│                                              │
│  Routes → Middleware → Controllers           │
│                       ↓                      │
│                    Services                  │
│                       ↓                      │
│                  Mongoose                    │
└──────────────────────┬───────────────────────┘
                       │
┌──────────────────────▼───────────────────────┐
│                  MongoDB                      │
│  Users / Skills / Requests / Messages        │
│  Notifications / Favorites / Sessions        │
│  Reviews                                     │
└──────────────────────────────────────────────┘

Optional real-time channel (planned):
Browser ⇄ Socket.IO server ⇄ authorized users
```

This is a target design, not a diagram of already-running services.

------------------------------------------------------------------------

## 2. Current implementation status

Based on the project status reported by the owner and the latest
inspection summary:

  Area                                  Reported status
  ------------------------------------- ------------------------------------------------
  React                                 Installed
  Vite                                  Installed
  App.jsx                               Still the default Vite template at last report
  Stitch exports                        Available in project folder named `ui`
  React integration of Stitch screens   Not started
  Backend                               Not started
  Authentication                        Not started
  MongoDB connection                    Not started
  API endpoints                         Not started
  Frontend-backend integration          Not started
  Production deployment                 Not completed
  Testing                               Not completed

This table must be rechecked against the repository before each major
phase. Do not change a status based only on the existence of a mockup or
documentation file.

------------------------------------------------------------------------

## 3. Technology stack

### 3.1 Frontend --- current foundation and intended tools

  -----------------------------------------------------------------------
  Technology              Purpose                 Status
  ----------------------- ----------------------- -----------------------
  React                   UI component library    Reported installed

  Vite                    Development server and  Reported installed
                          build tooling           

  JavaScript              Application language    Project is reported as
                                                  JavaScript

  React Router            Client-side navigation  Verify/install when
                                                  needed

  Axios                   HTTP client for backend Verify/install when
                          APIs                    needed

  Tailwind CSS            Utility-first styling   Verify project
                                                  configuration

  `@tailwindcss/vite`     Tailwind integration    Verify/install when
                          with Vite               needed

  Lucide React            Icons                   Verify/install when
                                                  needed
  -----------------------------------------------------------------------

Do not assume a package is installed. Inspect `package.json` and the
lockfile first. Install only missing packages required by the approved
implementation.

### 3.2 Backend --- planned

  Technology             Purpose                                 Status
  ---------------------- --------------------------------------- ---------
  Node.js                JavaScript runtime                      Planned
  Express.js             HTTP API framework                      Planned
  MongoDB                Document database                       Planned
  Mongoose               MongoDB object modeling                 Planned
  JSON Web Token (JWT)   Authentication token mechanism          Planned
  bcrypt                 Password hashing                        Planned
  Socket.IO              Real-time messaging and notifications   Planned

Versions should be selected at implementation time based on current
compatibility and maintained releases. Do not add dependencies before
the relevant phase.

### 3.3 Development and quality tools

Potential tools: - Git for version control. - ESLint for linting. -
Prettier for formatting. - Postman or an equivalent API client for
endpoint testing. - Vitest and React Testing Library for frontend tests,
if approved. - A backend test framework such as Jest or Vitest with an
HTTP test utility, if approved.

These are recommendations, not claims that the tools are currently
configured.

------------------------------------------------------------------------

## 4. Repository organization

The existing repository must be inspected before restructuring. Preserve
existing files and adapt the following proposal to the actual project.

### 4.1 Proposed top-level structure

``` text
QuickSkill/
│
├── ui/                         # Original Google Stitch exports; preserve
├── public/                     # Public static assets used by Vite
├── src/                        # React frontend source
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── layouts/
│   ├── routes/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   ├── data/
│   ├── constants/
│   ├── utils/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
│
├── server/                     # Planned backend; add in backend phase
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       ├── sockets/
│       ├── utils/
│       └── server.js
│
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── prd.md
└── ARCHITECTURE.md
```

The backend may eventually be maintained in a separate `server/` package
with its own `package.json`. The project owner should approve a
monorepo/workspace arrangement before introducing it.

### 4.2 Frontend folder responsibilities

**`assets/`** - Imported images, illustrations, and local fonts used by
components. - Keep original Stitch exports in `ui/`; copy only assets
needed by the React application.

**`components/`** - Reusable UI elements such as buttons, inputs, cards,
dialogs, badges, skill tags, and navigation items. - Components should
have clear responsibilities and avoid containing unrelated page logic.

**`pages/`** - Route-level screens such as Dashboard, Explore, Profile,
Exchanges, Chat, and other approved pages. - A page composes shared
components and page-specific sections.

**`layouts/`** - Shared page shells, such as public layout and
authenticated application layout. - Navigation and responsive shell
should be shared rather than duplicated.

**`routes/`** - Route definitions. - Protected-route logic. -
Route-level fallback and not-found behavior.

**`context/`** - Shared application state only where it is genuinely
needed, such as authentication state. - Avoid placing all page state in
one global context.

**`hooks/`** - Reusable custom React hooks.

**`services/`** - API client configuration and functions grouped by
domain. - UI components should not construct raw API URLs throughout the
application.

**`data/`** - Temporary mock data for frontend-only development. -
Clearly separate mock data from real API responses.

**`constants/`** - Shared constants such as route names and fixed option
lists.

**`utils/`** - Pure helper functions, formatting, and validation
helpers.

**`styles/`** - Global styles, design tokens, and shared styling
configuration.

### 4.3 Backend folder responsibilities

**`config/`** - Environment configuration and database connection setup.

**`controllers/`** - Translate HTTP requests into service calls and
format HTTP responses. - Keep business logic out of route definitions.

**`middleware/`** - Authentication, authorization, request validation,
and centralized error handling.

**`models/`** - Mongoose schemas and model definitions.

**`routes/`** - Express route declarations grouped by domain.

**`services/`** - Business rules and operations such as request
acceptance and matching.

**`sockets/`** - Socket.IO setup, authentication, room membership, and
event handlers.

**`utils/`** - Shared backend helpers.

------------------------------------------------------------------------

## 5. Frontend architecture

### 5.1 Component-based design

Build the UI from reusable components. Examples include: - `AppButton` -
`FormInput` - `SkillTag` - `SkillCard` - `StudentCard` -
`ProfileAvatar` - `SearchBar` - `FilterPanel` - `ExchangeRequestCard` -
`NotificationItem` - `EmptyState` - `LoadingState` - `ErrorState`

These are examples, not mandatory names. Reuse existing Stitch
components and the current codebase conventions where possible.

### 5.2 Page and layout separation

Use shared layouts for common navigation and page structure.

Proposed route categories: - Public routes: landing, login, signup,
forgot password. - Authenticated routes: dashboard, profile, explore,
exchanges, chat, sessions, favorites, reviews, notifications, settings.

The exact routes must match the final approved screen inventory. Do not
create invented screens solely to fill this list.

### 5.3 Routing

Use React Router if it is approved and installed.

Recommended principles: - Keep route definitions centralized. - Use a
public layout for visitor-facing pages. - Use an authenticated layout
for protected application pages. - Redirect unauthenticated users away
from protected pages. - Handle unknown routes with a not-found page only
after its design or behavior is approved. - Do not rely on frontend
route protection as a security boundary; the backend must enforce
authorization.

### 5.4 State management

Start with React state and context for simple application needs.

Suggested separation: - Authentication context: current user and
authentication status. - Page-local state: form inputs, open dialogs,
selected filters. - Server state: data fetched from APIs. - Temporary
demo state: mock data while the backend is unavailable.

Do not add a large state-management library unless project complexity
demonstrates a need.

### 5.5 API service layer

When the backend is introduced: - Configure one Axios instance. - Set
the API base URL using an environment variable. - Group API functions by
domain. - Handle HTTP errors consistently. - Avoid hardcoding secrets or
private server credentials in frontend environment variables. - Use a
documented authentication mechanism and handle expired sessions.

Example proposed environment variable:

``` env
VITE_API_BASE_URL=http://localhost:5000/api
```

This is a local development example only. The actual port and deployment
URL must be confirmed during backend setup.

### 5.6 Mock data strategy

Before APIs exist: - Use clearly identified mock data. - Keep mock data
in a dedicated location. - Use realistic but fictional sample users. -
Never present sample messages, reviews, or activity as real user data. -
Make it possible to replace mock service functions with API service
functions later.

------------------------------------------------------------------------

## 6. Backend architecture

### 6.1 Request lifecycle

A typical REST request should follow:

``` text
Client request
     ↓
Express route
     ↓
Validation / authentication middleware
     ↓
Controller
     ↓
Service (business rules)
     ↓
Mongoose model
     ↓
MongoDB
     ↓
Service / controller response
     ↓
Client
```

### 6.2 Route design principles

-   Use REST conventions.
-   Group endpoints by resource.
-   Use appropriate HTTP methods and status codes.
-   Validate request parameters and body data.
-   Require authentication for private resources.
-   Check resource ownership or participant membership.
-   Return consistent JSON response structures.
-   Do not expose stack traces or internal secrets in production
    responses.

### 6.3 Controller and service separation

Controllers should: - Read validated request data. - Call the
appropriate service. - Set the response status and body. - Pass
unexpected errors to centralized error middleware.

Services should: - Apply product business rules. - Coordinate model
operations. - Enforce exchange lifecycle transitions. - Keep reusable
business logic independent from Express request objects where practical.

------------------------------------------------------------------------

## 7. Proposed MongoDB data model

These are conceptual collection designs. Field names, indexes,
validation, and embedding/reference decisions should be finalized before
implementation.

### 7.1 Users

Purpose: Store account and profile information.

Potential fields: - `_id` - `name` - `email` (unique) - `passwordHash` -
`profileImage` - `college` - `location` - `about` - `languages` -
`availability` - `privacySettings` - `createdAt` - `updatedAt`

Do not store a plain-text password. Sensitive account fields must not be
returned in public profile responses.

### 7.2 Skills

Purpose: Store reusable skill definitions if the product needs a shared
skill catalog.

Potential fields: - `_id` - `name` - `category` - `description` -
`createdAt`

A skill catalog can help avoid inconsistent spellings. Whether skills
should instead be embedded in user profiles is a design decision to
confirm before coding.

### 7.3 User skill entries

Purpose: Represent a user's relationship to a skill.

Potential fields: - `_id` - `userId` - `skillId` or normalized skill
name - `type` (`teach` or `learn`) - `experienceLevel` - `description` -
`createdAt` - `updatedAt`

Enforce a rule preventing duplicate entries for the same user, skill,
and type.

### 7.4 Exchange Requests

Purpose: Store proposed exchanges and their lifecycle.

Potential fields: - `_id` - `senderId` - `recipientId` -
`proposedSkills` - `message` - `status` - `createdAt` - `updatedAt` -
`respondedAt`

Suggested statuses: - `pending` - `accepted` - `rejected` - `cancelled`

Validate every status transition. An accepted request may create or
represent an active exchange, but the exact data model for separating a
request from an exchange must be decided before implementation.

### 7.5 Messages

Purpose: Store conversation messages.

Potential fields: - `_id` - `conversationId` or `exchangeId` -
`senderId` - `recipientId` (if using direct messages) - `body` -
`createdAt` - `readAt`

Only authorized participants should be able to read or send messages in
a conversation.

### 7.6 Notifications

Purpose: Store in-app events for a user.

Potential fields: - `_id` - `userId` - `type` - `title` - `body` -
`relatedResourceType` - `relatedResourceId` - `isRead` - `createdAt`

Notification content should not expose private data to the wrong user.

### 7.7 Favorites

Purpose: Store profiles saved by a user.

Potential fields: - `_id` - `userId` - `favoriteUserId` - `createdAt`

Create a unique compound index on `userId` and `favoriteUserId` to
prevent duplicate favorites.

### 7.8 Sessions

Purpose: Store planned learning sessions.

Potential fields: - `_id` - `exchangeId` - `createdBy` -
`participants` - `title` or `topic` - `scheduledStart` -
`scheduledEnd` - `timeZone` - `status` - `meetingLink` (only if an
approved provider is integrated) - `createdAt` - `updatedAt`

Validate that the session belongs to an eligible exchange and that the
scheduled time is valid.

### 7.9 Reviews

Purpose: Store feedback associated with a completed exchange.

Potential fields: - `_id` - `exchangeId` - `reviewerId` - `revieweeId` -
`rating` - `comment` - `createdAt` - `updatedAt`

The backend must verify that: - The reviewer participated in the
exchange. - The exchange is completed. - The reviewee is another
participant. - Duplicate reviews follow the approved review policy.

### 7.10 Data relationship summary

-   A user can have many user-skill entries.
-   A user can send and receive many exchange requests.
-   An accepted exchange can have messages and sessions.
-   A user can have many notifications.
-   A user can favorite many other users.
-   A completed exchange can have eligible reviews.

Use MongoDB references for independently queried entities and embed
small data only when it simplifies access without creating update
inconsistencies.

------------------------------------------------------------------------

## 8. Proposed REST API design

All endpoints below are proposed. They do not exist until implemented
and tested.

Base path example: `/api`

### 8.1 Authentication

  Method   Endpoint                  Purpose
  -------- ------------------------- -------------------------------------------
  POST     `/auth/register`          Create an account
  POST     `/auth/login`             Sign in
  POST     `/auth/logout`            Sign out / invalidate session as designed
  GET      `/auth/me`                Get current authenticated user
  POST     `/auth/forgot-password`   Start password reset
  POST     `/auth/reset-password`    Complete password reset

### 8.2 Users and profiles

  Method   Endpoint           Purpose
  -------- ------------------ -----------------------------------
  GET      `/users/me`        Get own profile
  PATCH    `/users/me`        Update own profile
  GET      `/users/:userId`   View permitted public profile
  GET      `/users`           Search/list discoverable profiles

### 8.3 Skills

  Method   Endpoint                      Purpose
  -------- ----------------------------- ---------------------
  GET      `/skills`                     List skill catalog
  POST     `/users/me/skills`            Add a user skill
  PATCH    `/users/me/skills/:entryId`   Update a user skill
  DELETE   `/users/me/skills/:entryId`   Remove a user skill

### 8.4 Explore and matching

  Method   Endpoint     Purpose
  -------- ------------ -------------------------------------
  GET      `/explore`   Search and filter students
  GET      `/matches`   Get complementary skill suggestions

The matching endpoint must use actual user skill data. Any score must
have a documented calculation.

### 8.5 Exchange requests and exchanges

  ---------------------------------------------------------------------------------
  Method                  Endpoint                          Purpose
  ----------------------- --------------------------------- -----------------------
  POST                    `/exchange-requests`              Send a request

  GET                     `/exchange-requests/sent`         List sent requests

  GET                     `/exchange-requests/received`     List received requests

  PATCH                   `/exchange-requests/:id/accept`   Accept a request

  PATCH                   `/exchange-requests/:id/reject`   Reject a request

  PATCH                   `/exchange-requests/:id/cancel`   Cancel an eligible
                                                            request

  GET                     `/exchanges`                      List the current user's
                                                            exchanges

  GET                     `/exchanges/:id`                  View an authorized
                                                            exchange

  PATCH                   `/exchanges/:id/complete`         Complete according to
                                                            approved rules
  ---------------------------------------------------------------------------------

The server must verify the actor, request status, and participant
permissions for every transition.

### 8.6 Messages

  ---------------------------------------------------------------------------
  Method                  Endpoint                    Purpose
  ----------------------- --------------------------- -----------------------
  GET                     `/exchanges/:id/messages`   Get messages for an
                                                      authorized exchange

  POST                    `/exchanges/:id/messages`   Send a message
  ---------------------------------------------------------------------------

Real-time delivery may be added through Socket.IO while REST endpoints
remain useful for loading message history.

### 8.7 Notifications

  Method   Endpoint                    Purpose
  -------- --------------------------- -----------------------------------
  GET      `/notifications`            List current user's notifications
  PATCH    `/notifications/:id/read`   Mark one notification as read
  PATCH    `/notifications/read-all`   Mark all as read

### 8.8 Favorites

  Method   Endpoint               Purpose
  -------- ---------------------- ---------------------
  GET      `/favorites`           List saved profiles
  POST     `/favorites/:userId`   Add a favorite
  DELETE   `/favorites/:userId`   Remove a favorite

### 8.9 Sessions

  Method   Endpoint          Purpose
  -------- ----------------- -----------------------------------
  GET      `/sessions`       List the user's sessions
  POST     `/sessions`       Schedule a session
  GET      `/sessions/:id`   View a session
  PATCH    `/sessions/:id`   Update an eligible session
  DELETE   `/sessions/:id`   Cancel/delete according to policy

### 8.10 Reviews

  --------------------------------------------------------------------------
  Method                  Endpoint                   Purpose
  ----------------------- -------------------------- -----------------------
  POST                    `/exchanges/:id/reviews`   Submit a review for an
                                                     eligible completed
                                                     exchange

  GET                     `/users/:userId/reviews`   List permitted reviews
                                                     for a user
  --------------------------------------------------------------------------

### 8.11 API response conventions

Use a consistent response structure, for example:

``` json
{
  "success": true,
  "data": {},
  "message": "Request completed successfully"
}
```

For errors:

``` json
{
  "success": false,
  "message": "A clear error message",
  "errors": []
}
```

These are proposed conventions. Avoid leaking internal exception
details.

------------------------------------------------------------------------

## 9. Authentication and security architecture

### 9.1 Password handling

-   Hash passwords on the server using bcrypt or an approved modern
    password-hashing configuration.
-   Never store or log plain-text passwords.
-   Validate password input.
-   Do not expose password hashes in API responses.

### 9.2 Authentication

-   Use the approved JWT/session strategy.
-   Set token expiry and refresh behavior deliberately.
-   If cookies are used, configure `HttpOnly`, `Secure` in production,
    and an appropriate `SameSite` policy.
-   If bearer tokens are used, define safe storage and expiry behavior.
-   Do not assume that storing a token in browser local storage is
    automatically secure.

The final token strategy must be selected before authentication
implementation.

### 9.3 Authorization

-   Authenticate protected requests on the server.
-   Verify ownership before changing a user's profile, skills,
    favorites, or settings.
-   Verify exchange participation before exposing exchange details,
    messages, or sessions.
-   Verify review eligibility on the server.
-   Never rely only on hiding frontend buttons.

### 9.4 Input validation

-   Validate IDs, strings, dates, enumerated values, and request bodies.
-   Reject invalid exchange status transitions.
-   Prevent malformed or unauthorized data from reaching database
    operations.
-   Apply appropriate rate limits to sensitive endpoints such as login
    and password reset.

### 9.5 Environment and secrets

-   Keep database credentials, JWT secrets, email provider keys, and
    other secrets in server environment variables.
-   Commit only an `.env.example` containing placeholder names, never
    real secrets.
-   Do not put server secrets in variables exposed to the Vite client.
-   Configure CORS for known application origins.

### 9.6 Privacy

-   Return only fields the current user is authorized to see.
-   Define public profile fields and private account fields.
-   Avoid exposing email addresses or sensitive account data by default.
-   Provide appropriate account and data-management behavior as the
    product requirements are finalized.

------------------------------------------------------------------------

## 10. Real-time communication architecture

Socket.IO is proposed for real-time chat and notifications.

### 10.1 Connection flow

1.  Client connects to the Socket.IO server.
2.  Server authenticates the connection.
3.  Server associates the connection with the authenticated user.
4.  Server authorizes room membership before joining an
    exchange/conversation room.
5.  Authorized events are delivered to participants.
6.  Client updates the relevant interface.

### 10.2 Example event names

Proposed event names: - `message:send` - `message:new` -
`message:read` - `notification:new` - `session:updated`

Event names and payloads must be finalized during implementation.

### 10.3 Security requirements

-   Never trust a user ID supplied by the client without verifying it
    against the authenticated connection.
-   Check exchange participation before joining rooms.
-   Validate event payloads.
-   Do not broadcast private messages globally.
-   Persist messages before confirming successful delivery where
    appropriate.
-   REST endpoints should remain available for history and recovery if a
    socket disconnects.

------------------------------------------------------------------------

## 11. Frontend-backend integration

### 11.1 Integration sequence

1.  Complete approved frontend screens using mock data.
2.  Define API contracts for one feature area.
3.  Implement and test the backend endpoint.
4.  Add the corresponding frontend API service.
5.  Replace mock data for that feature.
6.  Test success, empty, loading, validation, unauthorized, and
    server-error states.
7.  Repeat for the next feature area.

### 11.2 API client

Use a shared Axios instance with: - Base URL from `VITE_API_BASE_URL`. -
Common JSON headers where appropriate. - Consistent response/error
handling. - Authentication handling based on the approved token/cookie
strategy.

### 11.3 Environment examples

Frontend `.env.example` may contain:

``` env
VITE_API_BASE_URL=http://localhost:5000/api
```

Backend `.env.example` may contain placeholders such as:

``` env
PORT=5000
MONGODB_URI=
JWT_SECRET=
CLIENT_ORIGIN=http://localhost:5173
```

Never put real credentials in these example files. Actual values belong
in local, ignored environment files or a secure deployment secret
manager.

------------------------------------------------------------------------

## 12. Error handling and observability

### 12.1 Frontend

-   Show field-level validation messages.
-   Show clear request failure messages.
-   Provide retry actions where appropriate.
-   Avoid blank screens when a request fails.
-   Log useful development diagnostics without exposing secrets.

### 12.2 Backend

-   Use centralized error middleware.
-   Return appropriate HTTP status codes.
-   Validate input before database writes.
-   Log errors with enough context to debug, but do not log passwords,
    tokens, or private message contents unnecessarily.
-   Separate development diagnostics from production responses.

### 12.3 Important status codes

Use standard HTTP semantics, including: - `200 OK` for successful reads
or updates with a response body. - `201 Created` for successfully
created resources. - `204 No Content` when an operation succeeds with no
response body. - `400 Bad Request` for invalid input. -
`401 Unauthorized` for missing or invalid authentication. -
`403 Forbidden` for authenticated users lacking permission. -
`404 Not Found` for missing or inaccessible resources where
appropriate. - `409 Conflict` for conflicting state or duplicate
operations. - `500 Internal Server Error` for unexpected server
failures.

------------------------------------------------------------------------

## 13. Testing strategy

### 13.1 Frontend tests

-   Component rendering.
-   Form validation.
-   Navigation and protected-route behavior.
-   Search and filters.
-   Skill management interactions.
-   Exchange request UI states.
-   Responsive behavior and accessibility checks.

### 13.2 Backend tests

-   Authentication and authorization.
-   Profile ownership.
-   Skill CRUD.
-   Matching correctness.
-   Exchange request status transitions.
-   Message access control.
-   Notification ownership.
-   Session permissions.
-   Review eligibility.

### 13.3 Integration tests

-   Registration and login flow.
-   Profile and skill creation.
-   Discovering a complementary student.
-   Sending and accepting an exchange request.
-   Messaging authorized exchange participants.
-   Completing an exchange and submitting an eligible review.

### 13.4 Manual acceptance testing

Test the complete user journeys on desktop and mobile-sized viewports.
Test empty states, invalid input, loading states, and failed network
requests.

------------------------------------------------------------------------

## 14. Deployment architecture

Deployment choices are not yet selected.

A typical production arrangement may include: - Frontend static
hosting. - Node.js/Express API hosting. - Managed MongoDB hosting. -
HTTPS for all production traffic. - Environment-specific secrets. - CORS
restricted to the production frontend origin. - Database backups and
monitoring.

Before deployment: - Configure production environment variables. -
Disable verbose error responses. - Confirm secure cookie/token
settings. - Restrict database network access. - Test production build
and API connectivity. - Configure logging and backups.

Do not select or configure a provider without owner approval.

------------------------------------------------------------------------

## 15. Development roadmap

### Phase 1 --- Project foundation

-   Verify repository and dependencies.
-   Create and maintain project documentation.
-   Confirm frontend conventions and design tokens.
-   Preserve Stitch exports.

### Phase 2 --- Stitch-based frontend

-   Map each available Stitch screen to a React page.
-   Build shared layouts and components.
-   Implement approved screens.
-   Ask for approval for missing designs.
-   Verify responsive behavior.

### Phase 3 --- Frontend interactions

-   Use clearly identified mock data.
-   Implement forms, navigation, search, filters, and local UI
    interactions.
-   Represent exchange states accurately.
-   Do not claim that mock operations persist to a server.

### Phase 4 --- Backend foundation

-   Add the approved server structure.
-   Configure Express.
-   Configure MongoDB and Mongoose.
-   Add validation and error middleware.
-   Add health-check endpoint.

### Phase 5 --- Authentication and core APIs

-   Implement registration and login.
-   Implement profile and skill APIs.
-   Add authorization.
-   Test endpoints.

### Phase 6 --- Exchange workflows

-   Implement matching logic.
-   Implement exchange requests and status transitions.
-   Implement favorites and notifications.
-   Implement sessions and reviews according to approved rules.

### Phase 7 --- Communication

-   Implement message persistence.
-   Add Socket.IO authentication and authorized rooms.
-   Add real-time message and notification events.

### Phase 8 --- Integration

-   Connect frontend services to backend APIs.
-   Replace mock data feature by feature.
-   Test all user journeys.

### Phase 9 --- Quality and release

-   Fix defects.
-   Review security and privacy.
-   Test responsive layouts and accessibility.
-   Prepare deployment and operational documentation.

------------------------------------------------------------------------

## 16. Architecture decisions and pending confirmations

The following decisions must be confirmed or revisited before the
relevant implementation:

1.  Single repository with separate frontend/backend folders versus npm
    workspaces.
2.  Exact frontend dependency versions and styling setup.
3.  React Router version and route structure.
4.  Global state approach beyond React context.
5.  MongoDB schema details and whether skills are normalized or
    embedded.
6.  Authentication token strategy: secure cookies, bearer tokens, or
    another approved approach.
7.  Email verification and password-reset provider.
8.  Matching formula and ranking behavior.
9.  Exchange completion confirmation rules.
10. Chat access rules and whether chat is strictly exchange-based.
11. Session time-zone and cancellation rules.
12. Socket.IO deployment and scaling strategy if needed.
13. Hosting providers and production environment.
14. Logging, monitoring, backup, and retention requirements.

Do not silently decide major product or security behavior. Record
approved decisions here and update the PRD where they affect product
requirements.

------------------------------------------------------------------------

## 17. Architecture maintenance

-   Keep this document aligned with the actual codebase.
-   Mark proposed items as implemented only after code exists and has
    been tested.
-   Update folder structures when the repository changes.
-   Update API documentation when endpoints change.
-   Record important decisions and reasons.
-   Preserve original Google Stitch exports.
-   Do not make unrelated documentation changes during feature
    implementation.
