# QuickSkill --- Product Requirements Document (PRD)

**Document status:** Draft for project development\
**Product:** QuickSkill\
**Tagline:** Learn Together. Grow Together.\
**Primary audience:** College students and learners\
**Platform:** Responsive web application\
**Business model:** Free peer-to-peer skill exchange\
**Last updated:** 12 December 2026

> **Source-of-truth note:** This document records the product concept
> and requirements confirmed by the project owner. Features that are not
> yet confirmed or whose exact behavior is not defined are marked
> **Pending confirmation**. The Google Stitch exports in `ui/` remain
> the visual source of truth for screens that have designs. This
> document does not claim that any feature is already implemented.

------------------------------------------------------------------------

## 1. Product overview

### 1.1 Product description

QuickSkill is a free peer-to-peer skill exchange platform that helps
students learn from one another. A student can list skills they are able
to teach and skills they want to learn. The platform helps students
discover peers with complementary learning interests and request a
mutual skill exchange.

QuickSkill is not an online course marketplace, paid tutoring service,
or subscription platform. The exchange is based on mutual learning
rather than money.

### 1.2 Vision

Make practical peer learning easier to discover, organize, and continue
by connecting students who can help one another.

### 1.3 Tagline

**Learn Together. Grow Together.**

### 1.4 Problem statement

Students often want to learn practical skills but may not know which
peers can help them. At the same time, they may already have useful
knowledge that other students want to learn. Finding a suitable learning
partner, agreeing on an exchange, and coordinating sessions can be
difficult when these activities are spread across informal chats and
social platforms.

### 1.5 Proposed solution

QuickSkill provides a single platform where students can:

-   Create a profile describing their background and interests.
-   List skills they can teach and skills they want to learn.
-   Discover students with complementary skills.
-   Send, receive, and manage skill-exchange requests.
-   Communicate with accepted exchange partners.
-   Arrange learning sessions.
-   Track exchanges and provide feedback after completion.

### 1.6 Example exchange

-   Student A can teach Python and wants to learn UI/UX.
-   Student B can teach UI/UX and wants to learn Python.
-   QuickSkill helps them discover one another and request an exchange.
-   If both agree, they can coordinate their learning activities through
    the platform.

No money is charged for the exchange.

------------------------------------------------------------------------

## 2. Goals and success criteria

### 2.1 Product goals

1.  Help students discover peers who can teach skills they want to
    learn.
2.  Encourage reciprocal, mutually beneficial learning.
3.  Make skill-exchange requests and their statuses easy to understand.
4.  Provide a convenient place to communicate and coordinate sessions.
5.  Build trust through completed-exchange feedback.
6.  Keep the core service free.

### 2.2 MVP success indicators

The following are proposed product indicators, not existing measured
results:

-   Number of registered student accounts.
-   Percentage of profiles with at least one teach skill and one learn
    skill.
-   Number of exchange requests sent.
-   Request acceptance rate.
-   Number of exchanges marked completed.
-   Percentage of completed exchanges receiving a review.
-   Number of active users returning to use the platform.

Numeric targets should be set after the first usable release and initial
user testing.

### 2.3 Out of scope

The following are not part of the confirmed MVP:

-   Payment gateway or payment collection.
-   Paid tutoring, paid courses, or paid subscriptions.
-   Commission or transaction fees.
-   Claims that a match percentage is AI-generated unless a real, tested
    algorithm exists.
-   A built-in video meeting provider unless separately selected and
    approved.
-   Automated certificates or skill verification unless separately
    approved.

------------------------------------------------------------------------

## 3. Target users and user role

### 3.1 Primary target users

College students and learners who:

-   Want to learn practical or academic skills.
-   Have skills they are willing to share.
-   Prefer peer-to-peer learning.
-   Need help finding a suitable learning partner.
-   Want a simple way to organize an exchange.

### 3.2 User role

**Student / registered user**

A registered user can, subject to authentication and applicable privacy
rules:

-   Manage their own profile.
-   Add and maintain teach and learn skills.
-   Browse and search discoverable student profiles.
-   Send exchange requests.
-   Respond to requests addressed to them.
-   Communicate with accepted exchange partners.
-   Manage favorites.
-   Schedule and manage sessions.
-   Review an eligible completed exchange.

There is one confirmed primary user role. Additional roles such as
administrator or moderator are **pending confirmation**.

------------------------------------------------------------------------

## 4. Product scope and feature requirements

Priority labels: - **MVP:** Required for the first useful release. -
**Later:** Useful enhancement after the core experience works. -
**Pending:** Exact behavior or implementation needs owner approval.

### 4.1 Account registration and authentication --- MVP

Users should be able to create an account and sign in.

Expected capabilities: - Registration form with the fields required by
the approved design and backend model. - Login form. - Logout. - Form
validation and clear error messages. - Protected access to user-specific
features. - Passwords must never be stored in plain text.

Pending confirmation: - Exact required registration fields. - Email
verification requirement. - Whether login uses email only or supports
another identifier. - Password reset delivery method and token expiry
policy.

### 4.2 Forgot and reset password --- MVP/Pending

Expected user journey: 1. User selects the forgot-password option. 2.
User provides the account identifier required by the system. 3. The
system initiates a secure reset process. 4. User follows a time-limited
reset link or approved verification method. 5. User sets a new password.
6. The system confirms success without revealing whether unrelated
accounts exist.

The delivery provider and exact verification process are pending
technical selection.

### 4.3 Student profile --- MVP

Each user should have a profile that helps potential learning partners
understand who they are and what they can exchange.

Potential profile information: - Display name. - Profile image. - Email
or verified contact detail, with privacy controls. - College or
organization. - Location. - Short biography / About Me. - Skills they
can teach. - Skills they want to learn. - Experience level for each
skill. - Languages. - Availability.

The final required fields and visibility rules must be aligned with the
existing Stitch designs and approved privacy decisions.

### 4.4 Skill management --- MVP

Users should be able to: - Add a skill they can teach. - Add a skill
they want to learn. - Edit a skill entry. - Remove a skill entry. -
Select a category where categories are available. - Describe their
experience level where supported.

Business rules: - Teach skills and learn skills must be
distinguishable. - Duplicate entries should be prevented or handled
consistently. - A skill should not be presented as verified unless a
verification feature exists. - Skill categories and allowed experience
levels should be consistent throughout the application.

### 4.5 Explore students --- MVP

Users should be able to discover other students who may be suitable
exchange partners.

Expected capabilities: - Display discoverable student profiles. - Search
by skill or relevant profile information. - Filter using supported
fields such as skill, college, location, or availability, if those
fields are included in the approved design and data model. - Open a
student's profile. - View their teach and learn skills.

Privacy: - Do not expose private account information. - Only display
fields intended to be discoverable.

### 4.6 Complementary skill matching --- MVP

The platform should help identify students whose teach and learn skills
complement one another.

Example: - Current user teaches Python and wants UI/UX. - Another
student teaches UI/UX and wants Python. - These skills form a
potentially complementary exchange.

Matching requirements: - Base results on actual stored skill data. -
Explain why a pair is suggested where practical. - Do not fabricate
match percentages. - If a percentage is displayed, define and implement
the calculation transparently and consistently. - A match suggestion is
not an accepted exchange; a request and acceptance are still required.

The exact matching formula and weighting are pending confirmation.

### 4.7 Exchange requests --- MVP

A user should be able to send a request to another student to propose a
skill exchange.

Expected capabilities: - Send a request. - View sent requests. - View
received requests. - Accept a received request. - Reject a received
request. - Cancel an eligible outgoing request. - View request status
and relevant details.

Suggested statuses: - `pending` - `accepted` - `rejected` - `cancelled`

Status transitions must be validated by the backend once implemented.

Core business rule: **An exchange becomes active only after the
recipient accepts the request.**

A request must not be shown as an active exchange before acceptance.

### 4.8 My exchanges --- MVP

Users should be able to see exchanges associated with their account.

Expected information: - Other participant. - Skills being exchanged. -
Current status. - Relevant dates or session information. - Actions
available for the current status.

Suggested lifecycle: 1. Request sent. 2. Request accepted. 3. Exchange
active. 4. Exchange completed.

The exact process for marking an exchange completed, including whether
both participants must confirm, is pending confirmation.

### 4.9 Chat and communication --- MVP/Later

Users need a way to coordinate with an exchange partner.

Expected capabilities: - Conversation associated with the relevant user
or accepted exchange. - Message text. - Sender and timestamp. -
Conversation history. - Clear empty, loading, and error states.

Recommended restriction: - For the MVP, access to exchange-specific chat
should be limited to participants of an accepted exchange, unless the
owner approves another rule.

Real-time delivery using WebSockets / Socket.IO is planned. A basic
non-real-time implementation may be used first if needed.

File sharing, voice calls, video calls, and screen sharing are **Later /
Pending confirmation** and must not be implied as available until
implemented.

### 4.10 Notifications --- MVP

The application should inform users about relevant events, such as: - A
new exchange request. - A request being accepted or rejected. - A new
message. - An upcoming session or session change. - Other approved
exchange-related events.

Expected capabilities: - Notification list. - Read/unread state. - Mark
as read. - Navigate to the relevant item where appropriate.

Notification channels (in-app, email, push) and retention rules are
pending confirmation. The MVP can begin with in-app notifications.

### 4.11 Sessions --- MVP/Later

Users should be able to coordinate learning sessions for an accepted
exchange.

Potential capabilities: - Schedule a session. - Select date and time. -
View upcoming sessions. - View past sessions. - View session details. -
Update or cancel a session, subject to agreed rules.

Session scheduling rules, time-zone behavior, reminders, and
meeting-link provider are pending confirmation.

Do not create a video-conferencing service or claim that a join link
works until a provider and integration have been selected.

### 4.12 Favorites --- MVP

Users may save student profiles for later.

Expected capabilities: - Add a student to favorites. - Remove a student
from favorites. - View saved profiles. - Prevent duplicate favorites.

Favorites should be private to the account owner unless a different rule
is approved.

### 4.13 Reviews and ratings --- MVP/Later

Users may provide feedback about an exchange partner after an exchange
is completed.

Business rules: - Reviews are allowed only after a completed exchange. -
A user must have participated in the relevant exchange. - Prevent
reviews for unrelated users or exchanges. - Avoid duplicate reviews
unless an edit policy is approved. - Display review content respectfully
and safely.

Rating scale, review editing, moderation, and reporting are pending
confirmation.

### 4.14 Settings --- MVP

Users should be able to manage appropriate account and preference
settings.

Potential sections: - Profile details. - Account details. - Password
change. - Privacy preferences. - Notification preferences. - Logout.

Do not expose settings that are not supported by the backend or approved
product rules.

------------------------------------------------------------------------

## 5. Core user journeys

### 5.1 New user journey

1.  Visitor opens QuickSkill.
2.  Visitor views the product explanation.
3.  Visitor chooses to sign up.
4.  Visitor submits valid registration details.
5.  System creates the account.
6.  User signs in or is signed in according to the approved
    authentication flow.
7.  User completes their profile.
8.  User adds skills they can teach and skills they want to learn.
9.  User explores potential exchange partners.

### 5.2 Discover a learning partner

1.  User opens Explore.
2.  User searches or applies available filters.
3.  System displays matching student profiles.
4.  User opens a profile.
5.  User reviews teach and learn skills.
6.  User decides whether to send an exchange request or save the
    profile.

### 5.3 Send and accept an exchange request

1.  Sender selects a student and proposes an exchange.
2.  System validates the request.
3.  Request is stored with `pending` status.
4.  Recipient receives an in-app notification.
5.  Recipient reviews the proposal.
6.  Recipient accepts or rejects it.
7.  If accepted, the exchange becomes active.
8.  If rejected, it remains a rejected request and must not become
    active.

### 5.4 Conduct and complete an exchange

1.  Participants coordinate through the approved communication features.
2.  Participants schedule sessions if the feature is available.
3.  They conduct their learning exchange outside or inside the platform
    as supported.
4.  The exchange is marked completed according to the approved
    completion rule.
5.  Eligible participants may submit reviews.

### 5.5 Manage profile and skills

1.  User opens their profile.
2.  User edits profile details or skills.
3.  System validates the changes.
4.  Changes are saved.
5.  Updated information is reflected in discoverable profile views
    according to privacy settings.

------------------------------------------------------------------------

## 6. Business rules

1.  QuickSkill is completely free.
2.  No payment gateway, paid subscription, paid tutoring, paid course,
    or commission feature may be added.
3.  The exchange is based on mutual learning and skill sharing.
4.  An exchange is not active until the request is accepted.
5.  Only eligible participants can view or act on their exchange.
6.  Reviews are allowed only after a completed exchange.
7.  Matching must use real teach/learn skill data.
8.  Never invent match percentages, ratings, reviews, users, or activity
    as if they were real.
9.  Mock data must be clearly treated as development/demo data.
10. Protected features require authentication in the completed
    application.
11. Users may edit only their own profile, skills, settings, and other
    owned records.
12. The backend must validate important business rules; frontend checks
    alone are insufficient.

------------------------------------------------------------------------

## 7. Non-functional requirements

### 7.1 Usability

-   Clear navigation and page hierarchy.
-   Consistent labels and action wording.
-   Useful empty states.
-   Helpful validation and error messages.
-   Avoid unnecessary steps in common workflows.

### 7.2 Responsive design

-   Support desktop, tablet, and mobile layouts.
-   Prevent horizontal overflow.
-   Keep forms and interactive controls usable on touch devices.
-   Use the Stitch exports as the visual reference where available.

### 7.3 Performance

-   Avoid unnecessary re-renders and oversized assets.
-   Load only the data needed for the current view.
-   Use pagination or incremental loading when lists become large.
-   Optimize images and static assets.

### 7.4 Security and privacy

-   Hash passwords on the server.
-   Validate and sanitize untrusted input.
-   Enforce authorization on the server.
-   Do not expose secrets in frontend code.
-   Do not store sensitive authentication data insecurely.
-   Apply appropriate privacy defaults to profile and contact
    information.

### 7.5 Maintainability

-   Use reusable components and clear separation of concerns.
-   Keep API calls out of presentation components where practical.
-   Use consistent naming and error-handling patterns.
-   Document significant approved architectural decisions.

### 7.6 Accessibility

-   Use semantic HTML.
-   Associate form labels with inputs.
-   Support keyboard navigation.
-   Provide visible focus states.
-   Use sufficient color contrast.
-   Provide accessible names for icon-only buttons.

------------------------------------------------------------------------

## 8. UI/UX and design requirements

### 8.1 Visual source of truth

The Google Stitch exports stored in the project folder `ui/` are the
primary visual reference for the screens they contain.

The agent must: - Inspect the exported files and assets before
implementation. - Reuse the supplied design rather than inventing a
replacement. - Preserve the design's layout, hierarchy, colors,
typography, spacing, and component style as closely as practical. -
Convert the design into reusable React components. - Keep original
exports unchanged.

### 8.2 Known project design tokens

The project owner has identified: - Primary color: `#7C3AED` - Secondary
color: `#F3E8FF`

Other tokens such as font family, text colors, border radius, shadows,
spacing scale, and breakpoints must be extracted from the Stitch files
or approved by the owner. Do not guess that they are confirmed values.

### 8.3 Missing designs

The following screens were reported as not having Stitch designs at the
time of the project inspection: - Landing - Login - Signup - Forgot
Password - Sessions - Favorites - Reviews - Notifications - Settings

These screens must not be independently invented. The owner should
approve their designs or explicitly authorize a consistent design to be
created.

The current contents of `ui/` should be rechecked because the designs
may be added later.

------------------------------------------------------------------------

## 9. MVP and future scope

### 9.1 Proposed MVP

The first useful release should prioritize: 1. Registration and login.
2. Student profile. 3. Teach and learn skill management. 4. Explore and
search students. 5. Complementary skill suggestions. 6. Exchange request
lifecycle. 7. Basic exchange communication. 8. Basic session
coordination. 9. In-app notifications. 10. Favorites. 11. Completion and
review workflow. 12. Account settings.

The final MVP cut should be confirmed by the project owner based on
available time and implementation complexity.

### 9.2 Future enhancements

Potential future enhancements, subject to approval: - AI-assisted skill
recommendations. - Improved matching and ranking. - Learning progress
tracking. - Badges or gamification. - Community discussions or forums. -
Video meetings and screen sharing. - Resource attachments. -
Certificates or achievement records.

These are not commitments for the initial release.

------------------------------------------------------------------------

## 10. Acceptance criteria

The MVP can be considered ready for user testing when:

-   A user can register, sign in, and sign out.
-   A user can create and update their profile.
-   A user can add, edit, and remove teach/learn skills.
-   A user can explore other discoverable profiles.
-   Search and supported filters behave correctly.
-   Matching suggestions are derived from actual skill data.
-   A user can send an exchange request.
-   The recipient can accept or reject it.
-   An exchange is not active before acceptance.
-   Participants can access the approved communication workflow.
-   Users can manage sessions if session scheduling is included in the
    release.
-   Users can save and remove favorites.
-   Reviews are blocked until the exchange is completed.
-   Private data is not exposed to unauthorized users.
-   Core screens work at desktop and mobile sizes.
-   No payment or paid-tutoring functionality exists.
-   Critical flows pass manual or automated tests.

------------------------------------------------------------------------

## 11. Open questions requiring owner confirmation

1.  What exact fields are mandatory during registration?
2.  Is email verification required?
3.  What is the approved password reset method?
4.  Which profile fields are public, private, or optionally visible?
5.  What is the exact skill category list?
6.  What experience levels should be available?
7.  What is the exact complementary matching formula?
8.  Can a user send more than one request to the same student?
9.  Can a request contain multiple skills on either side?
10. Must both participants confirm completion?
11. Can a completed exchange be reopened?
12. What is the review scale and can reviews be edited?
13. What session time zone and reminder rules should apply?
14. Should chat be available only after request acceptance?
15. Is an administrator/moderator role required?
16. Which future features, if any, should be promoted into the MVP?

Until confirmed, implementation should use the least surprising behavior
consistent with the existing project designs and business rules, and
must not silently make major product decisions.

------------------------------------------------------------------------

## 12. Document maintenance

Update this PRD when the project owner approves a material product
change. Keep implemented status separate from planned requirements. Do
not mark a requirement complete merely because a UI mockup exists.
