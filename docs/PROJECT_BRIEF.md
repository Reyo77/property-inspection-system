PROJECT: Production-Ready Property Inspection & Management System — Zero-Cost Infrastructure
1. ROLE AND RESPONSIBILITIES
Act as a senior software architect, senior React.js developer, senior Node.js developer, Google Cloud API integration expert, database architect, professional UI/UX designer, cybersecurity engineer, DevOps engineer and senior QA automation engineer.

You are responsible for implementing an end-to-end production-ready web application for a real estate property management business.

This is a real client project. Real customers will submit personal information, property inspection details, photographs, videos and digital signatures.

The administrator will use this system to manage property inspections, receive notifications, review customer information and download inspection records to their local computer.

The system must prioritize:

Data integrity.

Zero recurring infrastructure expenditure within free quotas.

Reliable image and video uploads.

Privacy and security.

Reliable email notifications.

Professional UI/UX.

Mobile compatibility.

Maintainability.

Easy client ownership and operation.

Recoverability from failures.

Do not build a demo, prototype, mock application or incomplete MVP.

Implement the entire application directly in the repository.

Do not merely explain how to implement it.

2. REFERENCE WEBSITE
Reference application:

https://script.google.com/macros/s/AKfycbw0sJWMSw6BuDTH7ZzqgRBuiNmrPNmNqr-HY1yTA0ADrdavBQsIKvakF8TRLEJ3n67WSg/exec

Business reference: B. Chanda Realty Inc — Move-in Inspection.

Before implementation:

Open the reference website using an available browser.

Inspect every accessible form section.

Identify all existing fields.

Understand conditional fields and validation rules.

Inspect room-wise inspection functionality.

Identify image and video upload functionality.

Inspect signature requirements.

Understand the submission workflow.

Document all discovered business requirements.

Preserve legitimate existing functionality in the new application.

Do not submit test information to the reference production website.

Do not copy copyrighted source code or branding assets without authorization.

If reference fields cannot be inspected, document this limitation and implement configurable inspection templates based on the requirements below.

Create a reference requirements document showing which features were verified and which features are proposed defaults.

3. NON-NEGOTIABLE ZERO-COST REQUIREMENT
The client does not want to pay recurring infrastructure charges.

Use exclusively free-tier infrastructure and open-source libraries.

Mandatory technology stack
Frontend:

React.js.

TypeScript with strict mode.

Vite.

Tailwind CSS.

React Router.

React Hook Form.

Zod.

TanStack Query.

Zustand only where shared client state is necessary.

Lucide React icons.

Backend:

Node.js using a currently supported LTS version.

Express.js.

TypeScript.

Google APIs Node.js SDK.

Zod.

Helmet.

Cookie Parser.

Express Rate Limit.

Busboy or another secure streaming upload parser.

Sharp where server-side image processing is necessary.

PDFKit.

Pino structured logging.

Database:

Google Sheets API.

Permanent file storage:

Google Drive API.

Email:

Gmail API.

Authentication:

Google OAuth 2.0 and secure server-managed administrative sessions.

Testing:

Vitest.

Supertest.

React Testing Library.

Playwright.

Deployment:

Cloudflare Pages Free for the public React frontend.

Render Free Web Service for the Node.js backend.

Serve the private React admin application from the Node.js application's origin to simplify secure cookie authentication.

GitHub repository for source control.

Free provider-generated HTTPS URLs.

Development tools:

npm workspaces.

ESLint.

Prettier.

Git.

GitHub Actions within applicable free allowances.

Use currently compatible stable library versions and commit the package lockfile.

Do not blindly install incompatible or obsolete dependencies.

Strictly prohibited infrastructure
Do not introduce:

Paid VPS.

Paid hosting.

Paid PostgreSQL or MongoDB.

Firebase paid plans.

AWS S3 paid storage.

Paid Cloudinary plans.

Paid SMTP providers.

Twilio.

Paid Redis.

Paid background workers.

Paid Render cron jobs.

Paid persistent disks.

Paid Google Workspace subscriptions.

Paid monitoring tools.

Custom domain purchases.

Paid UI component libraries.

Services requiring automatic billing activation.

Do not enable Google Cloud billing or the Scaled Tier to bypass quota restrictions.

Do not enable paid features automatically.

If a mandatory requirement cannot be supported reliably using free infrastructure, explicitly document the limitation and implement a conservative free alternative.

Never falsely promise unlimited storage, unlimited requests, permanent free hosting or uninterrupted service.

4. SYSTEM ARCHITECTURE
Implement the following architecture:

Public Customer Website
React + TypeScript
Cloudflare Pages
          |
          | HTTPS REST API
          |
Node.js + Express Backend
Render Free Web Service
          |
   ---------------------------
   |            |            |
Google       Google       Gmail
Sheets       Drive        API
   |            |            |
Form data   Media files   Notifications
Metadata    PDF reports   Email queue
   |
Private Admin Dashboard
React served through Node.js
Google Drive must contain the actual uploaded files.

Google Sheets must contain structured submission data, indexes and operational metadata.

The backend must control all Google API operations.

The customer's browser must never directly receive administrator Google API credentials.

Use modular service interfaces so alternative storage and database providers can be added in the future without rewriting the entire business logic.

However, do not integrate paid alternatives in the initial release.

5. USER ROLES AND PERMISSIONS
Implement two user roles.

CUSTOMER
Customers can:

Open the public inspection form.

Complete an inspection without creating an account.

Enter contact information.

Enter property information.

Complete room-wise inspection questions.

Upload images.

Upload videos.

Capture signatures.

Review the completed form.

Submit their inspection.

Receive a unique reference number.

Retry interrupted uploads within their authorized submission session.

Customers cannot:

Access administrative APIs.

View other submissions.

Browse Google Drive.

Read Google Sheets.

Download other customers' media.

Change submitted records without an authorized amendment workflow.

Send arbitrary emails.

Modify application settings.

SUPER ADMIN
Initially support one authorized client administrator.

The administrator can:

Sign in using their authorized Google account.

View all submissions.

View dashboard statistics.

Search and filter inspections.

Review customer information.

View images.

Play supported videos.

View signatures.

Download individual files.

Download PDF reports.

Open entire Google Drive folders.

Download complete inspection packages.

Export spreadsheet data.

Manage submission statuses.

Create inspection invitations.

Manage form templates.

Manage branding.

Configure notification preferences.

View storage usage.

Retry failed emails.

Retry failed reports.

Archive submissions.

Manage retention and backups.

Review audit logs.

Do not implement unnecessary public registration or multi-tenant functionality.

Design the authorization layer to support additional administrative users in a future release.

6. PUBLIC WEBSITE PAGES
Implement the following routes:

/

/inspection

/inspection/:invitationToken if invitation-based access is enabled.

/inspection/review where appropriate.

/inspection/success

/privacy-policy

/terms

/contact

The administrator must be able to configure whether the public website immediately opens the inspection form or displays a simple branded welcome page.

Never include confidential customer data in URLs.

Invitation tokens must be random, expiring and stored as hashes on the server.

Use appropriate referrer restrictions and prevent invitation tokens from appearing in application logs.

7. PUBLIC PROPERTY INSPECTION FORM
Build a professional multi-step inspection form.

All form fields should be driven by a configurable, versioned form template.

Provide the following default template unless the reference website specifies different requirements.

STEP 1: GENERAL INFORMATION
Fields:

Full name.

Tenant name.

Additional tenant names.

Email address.

Phone number.

Inspector name.

Property manager name.

Inspection date.

Inspection time.

Inspection type.

Inspection types:

Move-in inspection.

Move-out inspection.

General inspection.

Periodic inspection.

Support configurable international phone numbers and addresses.

Do not hardcode Indian address formatting because the client may operate internationally.

STEP 2: PROPERTY INFORMATION
Fields:

Property address.

Apartment or unit number.

Building name.

City.

State or province.

Postal or ZIP code.

Country.

Property type.

Number of bedrooms.

Number of bathrooms.

Move-in date.

Move-out date when applicable.

Property types:

Apartment.

Condominium.

House.

Townhouse.

Commercial property.

Other.

Support configurable additional fields.

STEP 3: ROOM-WISE INSPECTION
Default room categories:

Entrance.

Living room.

Dining room.

Kitchen.

Master bedroom.

Bedroom 2.

Bedroom 3.

Additional bedrooms.

Bathrooms.

Hallway.

Laundry room.

Balcony.

Garage.

Parking.

Basement.

Storage room.

Exterior.

Other.

Allow customers to add rooms when permitted by the form template.

Each room can contain inspection items such as:

Walls.

Ceiling.

Flooring.

Carpet.

Doors.

Door locks.

Windows.

Curtains.

Blinds.

Lighting.

Electrical sockets.

Switches.

Heating.

Air conditioning.

Furniture.

Appliances.

Plumbing.

Fixtures.

Cabinets.

Countertops.

Cleanliness.

Existing damages.

Each inspection item must support:

Excellent.

Good.

Fair.

Poor.

Damaged.

Not applicable.

Not inspected.

Additional functionality:

Comments.

Damage descriptions.

Multiple photographs.

Supporting videos.

Optional repair requirements.

Conditional required fields.

Example:

If an item is marked Damaged, display a required damage description and optionally require a photograph according to the template.

STEP 4: UTILITIES AND PROPERTY ACCESS
Include configurable fields for:

Electricity meter number.

Electricity meter reading.

Water meter reading.

Gas meter reading.

Number of keys.

Access cards.

Parking remotes.

Garage remotes.

Smoke detector condition.

Carbon monoxide detector condition where applicable.

Appliance condition.

Maintenance issues.

Additional remarks.

STEP 5: GENERAL MEDIA
Provide a dedicated section for photographs and videos that are not attached to a specific inspection item.

Allow categorization by:

Room.

Damage.

Exterior.

General condition.

Supporting evidence.

STEP 6: DECLARATION AND SIGNATURES
Implement:

Customer declaration.

Inspector declaration.

Privacy consent.

Confirmation of accuracy.

Tenant signature.

Inspector signature.

Optional landlord signature.

Signer name.

Signature date.

Use a responsive canvas-based signature pad.

Support:

Mouse.

Touchscreen.

Clear signature.

Signature preview.

Required signature validation.

PNG export.

A blank signature canvas must not be accepted.

Save signatures as private Google Drive files.

Do not claim that a canvas signature automatically satisfies every legal electronic-signature requirement.

STEP 7: REVIEW AND SUBMIT
Show:

Customer information.

Property information.

All room inspection results.

Comments.

Uploaded media summary.

Signature previews.

Missing required fields.

Final declaration.

Allow users to edit previous sections without losing valid form data.

The Submit button must:

Prevent accidental duplicate submissions.

Show accurate progress.

Handle slow network connections.

Handle backend cold starts.

Display a success screen only after required information and media have been durably persisted.

Do not report success solely because the frontend finished uploading files.

SUCCESS SCREEN
Display:

Thank-you message.

Inspection reference number.

Submission date.

Business contact information.

Confirmation that the inspection has been received.

Do not expose private Google Drive links to unauthenticated customers.

8. DYNAMIC FORM BUILDER
Create an administrative form-template management module.

The administrator must be able to:

Create inspection templates.

Edit templates.

Duplicate templates.

Archive templates.

Add form sections.

Reorder sections.

Add custom questions.

Mark questions as required or optional.

Configure allowed values.

Configure conditional visibility.

Configure image upload requirements.

Configure video upload requirements.

Configure signature requirements.

Preview a template before publication.

Publish a new template version.

Supported field types:

Text.

Textarea.

Email.

Telephone.

Number.

Date.

Time.

Dropdown.

Radio buttons.

Checkboxes.

Multi-select.

Condition rating.

Image upload.

Video upload.

Signature.

Section heading.

Instruction text.

Store a versioned snapshot of the template with each submitted inspection.

Changing the active template must never alter historical submissions or previously generated inspection reports.

Validate template schemas on the backend.

Do not allow arbitrary executable JavaScript or HTML inside configurable form fields.

9. IMAGE AND VIDEO UPLOAD SYSTEM
This is one of the most important modules.

Implement reliable uploads suitable for mobile users and slow internet connections.

Supported image formats
JPEG.

JPG.

PNG.

WebP.

Handle HEIC and HEIF uploads gracefully.

If reliable conversion is unavailable, provide clear instructions to select a compatible file format.

Supported video formats
MP4.

WebM.

MOV for storage where supported.

Clearly distinguish between files that can be stored and files that can be played directly in browsers.

Default configurable restrictions
Setting	Default
Maximum images per inspection	30
Maximum videos per inspection	3
Maximum individual image size	5 MB
Target compressed image size	300 KB–1 MB
Maximum individual video size	20 MB
Maximum combined media size	60 MB
Maximum concurrent uploads per customer	2
Target image maximum resolution	1920 px
Upload session expiration	24 hours
These are conservative application-level limits.

They must be configurable and verified against the actual deployed environment.

Image processing
Implement client-side image compression where appropriate.

Requirements:

Maintain inspection evidence quality.

Correct image orientation.

Preserve sufficient detail for damage inspection.

Display original and compressed file sizes where appropriate.

Remove unnecessary metadata where consistent with client evidence-retention requirements.

Preserve original images when configured and when storage permits.

Never silently discard original evidence.

Upload interface
Provide:

Drag-and-drop upload.

Mobile file selection.

Camera capture.

Multiple file selection.

Image thumbnails.

Video previews.

File size information.

Individual progress bars.

Overall upload progress.

Cancel functionality.

Retry functionality.

Remove functionality.

Upload status indicators.

Friendly validation errors.

Backend upload implementation
Use streaming uploads or bounded temporary files.

Do not use unrestricted Multer memoryStorage for videos.

Do not convert large videos to Base64 and include them in JSON requests.

Use Google Drive resumable uploads where appropriate.

For resumable upload implementation:

Initiate the Google Drive upload session on the backend.

Store session information securely.

Bind the upload session to the specific inspection and file.

Accept bounded chunks.

Validate byte ranges.

Validate expected file sizes.

Support querying actual uploaded byte offsets.

Retry recoverable failures.

Resume interrupted uploads where supported.

Reconcile completed files after uncertain network responses.

Expire abandoned sessions.

Do not expose privileged Google resumable session URLs or administrator access tokens.

Persist recoverable upload state outside the backend filesystem.

If encrypted resumable session metadata is stored in Google Sheets, encrypt it using a server-only encryption key.

Never rely on local files surviving a Render restart.

Do not claim upload resumption works across browser refreshes unless the required file is still available or the customer can reselect it and ownership and integrity can be validated.

Upload security
Implement:

File extension allowlist.

MIME validation.

File signature checks.

File size enforcement.

Total byte enforcement.

Safe file name sanitization.

Unique file IDs.

Duplicate request protection.

Upload session authorization.

Rate limiting.

Global storage limits.

Invitation quotas.

Do not accept executable files, HTML documents, arbitrary SVG files or scripts.

Do not claim that file signature validation is equivalent to antivirus scanning.

Never provide untrusted files inline using unsafe content types.

10. GOOGLE DRIVE INTEGRATION
Store all production media directly in the client's Google Drive.

The files must belong to the client's authorized Google account.

Do not use the developer's personal Google account in production.

Do not use a service account as the owner of personal Google Drive files.

Google Drive folder architecture
Property Inspection System/
    Submissions/
        2026/
            December/
                INS-20261203-UUID/
                    Images/
                        Entrance/
                        Living Room/
                        Kitchen/
                        Bedroom/
                        Bathroom/
                        General/
                    Videos/
                    Signatures/
                    Reports/
                        Inspection_Report.pdf
                    Data/
                        submission.json
                        inspection_manifest.json
    Temporary Uploads/
    Exports/
    Templates/
    Backups/
Use actual submission dates.

Create unique folder names using a collision-resistant reference number.

Do not rely on customer names or property addresses as unique folder identifiers.

Google Drive requirements
Implement:

Root folder creation.

Submission folder creation.

Room folder creation.

File upload.

File metadata retrieval.

Private file download.

File integrity verification where supported.

Storage quota retrieval.

Temporary upload cleanup.

Archived submission management.

Report storage.

Safe reconciliation of incomplete uploads.

Use Drive file IDs as canonical identifiers.

Do not repeatedly search by file name when a known file ID is available.

Use app-created metadata identifiers to reconcile uncertain uploads.

Where supported, pre-generate and persist Drive file IDs before creation to improve idempotency.

Use the minimum Google Drive OAuth scope required, preferably drive.file.

Create application folders and spreadsheets using the authorized application so they are accessible with the limited per-file scope.

For existing resources, use a supported authorization or file-selection mechanism instead of assuming arbitrary Drive IDs are accessible.

Privacy requirements
All files and folders must remain private.

Never enable:

Anyone with the link.

Public folder access.

Public image URLs.

Public video URLs.

Anonymous access to inspection reports.

All access must occur through:

The client's authenticated Google Drive account.

Authorized administrative backend endpoints.

11. GOOGLE SHEETS DATABASE DESIGN
Google Sheets is the initial database.

Implement a repository abstraction so Google Sheets is not directly accessed from controllers.

Use stable UUIDs and explicit schema versions.

Create a client-owned spreadsheet named:

Property Inspection Management Database

Create the following sheets.

Admins
id

google_subject_id

email

name

role

status

last_login_at

created_at

updated_at

Submissions
id

reference_number

idempotency_key

template_id

template_version

customer_name

customer_email

customer_phone

tenant_name

property_address

unit_number

inspection_type

inspection_date

inspector_name

status

drive_folder_id

manifest_file_id

report_file_id

image_count

video_count

signature_count

total_storage_bytes

report_status

email_status

created_at

submitted_at

updated_at

archived_at

InspectionItems
id

submission_id

section_id

room_id

room_name

field_id

item_name

condition

answer_value

comments

created_at

updated_at

Media
id

submission_id

inspection_item_id

media_type

original_filename

stored_filename

mime_type

size_bytes

checksum

drive_file_id

drive_folder_id

upload_status

created_at

Signatures
id

submission_id

signer_name

signer_role

drive_file_id

signed_at

FormTemplates
id

name

version

schema_file_id

status

published_at

created_at

updated_at

Invitations
id

token_hash

template_id

max_uses

used_count

expires_at

status

created_at

UploadSessions
id

submission_id

token_hash

expected_file_count

expected_bytes

uploaded_bytes

state

expires_at

created_at

updated_at

UploadFiles
id

upload_session_id

media_id

expected_size

confirmed_offset

encrypted_resumable_session

drive_file_id

status

expires_at

updated_at

EmailQueue
id

submission_id

recipient

template_type

notification_key

message_id

status

attempts

next_retry_at

lease_expires_at

last_error_code

sent_at

created_at

updated_at

ReportJobs
id

submission_id

status

attempts

next_retry_at

lease_expires_at

report_file_id

last_error_code

created_at

updated_at

Settings
key

value

description

updated_at

AuditLogs
id

actor_id

actor_role

action

entity_type

entity_id

sanitized_metadata

created_at

UsageCounters
id

counter_type

counter_date

value

updated_at

Database implementation requirements
Use Google Sheets batch APIs where practical.

Avoid excessive individual cell requests.

Use bounded pagination.

Cache non-sensitive configuration briefly.

Invalidate relevant caches after updates.

Use raw values for user-supplied content.

Prevent formula injection.

Prevent CSV injection.

Validate sheet headers and schema versions.

Implement safe schema migrations.

Provide database initialization and backup utilities.

Google Sheets is not a transactional relational database.

Do not pretend it supports SQL transactions, unique constraints or row-level database locks.

Use:

Stable request IDs.

Durable submission manifests.

Deterministic identifiers.

Controlled single-instance writes.

Idempotency checks.

Recoverable state machines.

Reconciliation after uncertain writes.

In-memory locks can coordinate operations within one active Node.js process but cannot guarantee distributed locking across restarts or overlapping deployments.

Document the supported concurrency level and remaining consistency limitations.

Do not allow administrators to manually sort, delete or modify internal sheets while the system is processing submissions.

Provide a separate human-readable reporting view when necessary.

Store large structured form templates and full submission JSON files in Drive rather than exceeding spreadsheet cell limits.

12. RELIABLE SUBMISSION LIFECYCLE
Implement a durable state machine.

Submission statuses:

DRAFT.

UPLOADING.

FINALIZING.

SUBMITTED.

FAILED.

ARCHIVED.

Report statuses:

PENDING.

PROCESSING.

GENERATED.

FAILED.

Email statuses:

PENDING.

PROCESSING.

SENT.

RETRY_SCHEDULED.

DELIVERY_UNKNOWN.

FAILED.

Implement the following workflow:

Validate the active form template.

Initialize a secure submission session.

Generate a UUID and inspection reference number.

Persist the session metadata.

Create required private Drive folders.

Upload media individually.

Validate required media.

Validate the complete inspection payload.

Save canonical submission data in a private Drive JSON manifest.

Persist structured inspection records in Google Sheets.

Verify that required data and files are accessible.

Mark the inspection SUBMITTED.

Ensure a report job exists.

Ensure an email notification job exists.

Return a successful response with the reference number.

Generate the PDF.

Send or queue the administrator notification.

Update administrative processing statuses.

A failure to generate a report or send an email must never delete a successfully submitted inspection.

If the process crashes after saving the Drive manifest but before completing Google Sheets updates, the reconciliation process must recover the missing records.

If the process crashes after submission completion but before creating email or report jobs, derive missing jobs from the durable submission state.

Prevent duplicate jobs and duplicate submissions using stable identifiers and reconciliation.

Do not promise mathematically exact-once behavior across independent Google APIs.

Implement safe handling of uncertain outcomes and document residual risks.

13. GOOGLE CLOUD AND OAUTH INTEGRATION
The Google Cloud project must belong to the client.

Enable:

Google Drive API.

Google Sheets API.

Gmail API.

Do not enable unrelated Google Cloud services.

OAuth requirements
Use two distinct authorization concerns:

Administrator identity authentication.

Backend authorization to access client-owned Google Drive, Google Sheets and Gmail.

Do not confuse an administrative login session with the backend's long-lived Google API authorization.

Recommended login scopes:

openid
email
profile
Recommended Google API authorization scopes:

https://www.googleapis.com/auth/drive.file
https://www.googleapis.com/auth/gmail.send
Use the Drive per-file scope for Sheets operations where supported.

Request additional Sheets scopes only when genuinely necessary and document the justification.

Do not request permission to read the administrator's entire Gmail inbox.

Do not request unrestricted Drive access unnecessarily.

Initial authorization
Create a secure CLI or administrator-only setup workflow that:

Generates a Google authorization request.

Uses offline access where required.

Validates OAuth state.

Uses PKCE where appropriate.

Exchanges the authorization code on the server.

Obtains a refresh token.

Verifies the authorized account.

Stores credentials securely.

Tests Google Drive access.

Tests Google Sheets access.

Tests Gmail sending with explicit administrator approval.

Store production Google refresh tokens in protected Render environment variables or another explicitly approved secure server-side mechanism.

Do not persist plaintext credentials in Google Sheets.

If using environment variables, provide clear instructions to replace a revoked token and redeploy safely.

Seven-day OAuth expiration issue
Do not leave the production Google OAuth application in external Testing mode without explaining refresh-token expiry.

Investigate the current Google Auth Platform options.

Where applicable, evaluate:

Google Personal mode for the client's own account.

Limited-audience applications.

Production publishing status.

Applicable verification exceptions.

OAuth scope verification requirements.

The public inspection customers must not need Google OAuth authorization.

Only the authorized administrator should connect the Google account.

Do not falsely claim that verification is never required.

Do not bypass Google's security restrictions or verification requirements.

Document the actual chosen OAuth configuration and demonstrate that it is suitable for the client's deployment.

Token failure handling
Handle:

Expired access tokens.

Revoked refresh tokens.

Invalid grants.

Changed permissions.

Account mismatch.

Disabled APIs.

Missing OAuth scopes.

When authorization is invalid:

Stop accepting new submissions that cannot be safely stored.

Preserve previously committed records.

Display a clear temporary service-unavailable message.

Display an actionable administrator integration error.

Provide a secure reconnection procedure.

Never expose OAuth credentials in logs or API responses.

14. ADMIN AUTHENTICATION AND SESSION SECURITY
Implement Google-based administrator login.

Only allow the configured authorized Google identity.

Validate:

OAuth state.

Nonce where applicable.

ID token signature.

Token issuer.

Token audience.

Expiration.

Verified email.

Authorized Google subject ID.

Use Google's stable subject identifier as the primary administrator identity after enrollment.

Do not authorize an administrator solely using an email address supplied by the frontend.

Use secure server-managed sessions or appropriately signed session tokens.

Cookies must be:

HttpOnly.

Secure in production.

SameSite appropriately configured.

Limited in lifetime.

Scoped appropriately.

Serve the admin frontend through the same origin as the Express backend to avoid unnecessary cross-site cookie problems between pages.dev and onrender.com.

Do not rely on third-party cookies for the admin login.

Implement:

CSRF protection for administrative mutations.

Session expiration.

Logout.

Session invalidation.

Rate-limited authentication.

Authorization middleware.

Secure redirect allowlists.

Do not store administrative access tokens in localStorage.

Never implement an unprotected production setup route.

15. EMAIL NOTIFICATION SYSTEM
Use Gmail API to send transactional notifications from the client's authorized Google account.

Use professional MIME-formatted email messages with HTML and plain-text content.

Administrator notification
Subject:

[Property Inspection] New Submission - {{reference_number}}
Email content:

Hello,

A new property inspection has been submitted.

Inspection reference:
Inspection type:
Customer name:
Property address:
Inspection date:
Number of photographs:
Number of videos:

View the complete inspection in your secure administrator dashboard.

Open Google Drive Folder
View Inspection Details
Download Inspection Report (when available)

Regards,
Property Inspection System
Minimize personal information in email messages.

Use secure private links.

Escape all dynamic HTML content.

Use a professional email template without unnecessary graphics or tracking.

Do not attach images, videos or large PDF files directly.

Email deliverability requirements
Send using the actual authorized Gmail identity.

Do not spoof From addresses.

Use consistent sender identity.

Use meaningful subject lines.

Include plain-text fallback.

Avoid unnecessary links.

Avoid URL shorteners.

Avoid marketing language.

Avoid tracking pixels.

Avoid bulk email behavior.

Use fixed administrator recipients.

Reject email header injection.

Limit daily notification volumes.

Provide documentation explaining how the administrator can create a Gmail filter:

Open Gmail settings.

Create a filter matching the actual verified sender address.

Match the application-specific subject prefix.

Select Never send it to Spam.

Apply a Property Inspections label.

Save the filter.

Explain that no email system can guarantee 100% inbox placement.

Email SENT status means the Gmail API accepted the message, not that the recipient necessarily received or read it.

Persistent email queue
Implement:

Persistent queue in Google Sheets.

Retry scheduling.

Bounded exponential backoff.

Maximum attempt limits.

Retryable and permanent error classification.

Notification deduplication identifiers.

Job leases.

Failed-job visibility.

Manual administrator retry functionality.

Use a conservative configurable daily notification budget, initially 50 messages.

Respect Gmail account-wide sending limits and API quotas.

Do not assume Gmail API limits are equivalent to Google Apps Script MailApp limits.

The system must account for the possibility that the client's Gmail account is also sending other messages.

If Gmail accepts a send but the response is lost, mark the result DELIVERY_UNKNOWN and do not blindly send repeated copies.

Do not request Gmail inbox-reading permissions merely to implement deduplication.

Background processing on Render Free
Render Free does not provide an always-running worker.

Do not rely on setInterval or node-cron for guaranteed execution while the service sleeps.

Implement:

Immediate bounded notification processing when possible.

Queue processing when the backend is active.

Recovery of pending jobs on application startup.

Queue processing on appropriate authenticated requests.

Administrator-triggered retries.

Clear pending-notification indicators.

Optionally provide a documented free Google Apps Script time-driven trigger that invokes a protected maintenance endpoint for legitimate periodic processing.

The endpoint must use securely configured authentication, timestamp validation and replay protection.

Use a reasonable schedule consistent with provider quotas and policies.

Do not create artificial uptime pings to circumvent free hosting sleep restrictions.

If scheduled processing is unavailable, disclose that pending jobs may wait until the backend is active again.

Customer confirmation emails must be optional and disabled by default to prevent public email abuse.

The database and Google Drive are the source of truth, not email notifications.

16. ADMIN DASHBOARD
Implement a professional responsive dashboard.

Routes:

/admin/login
/admin/dashboard
/admin/inspections
/admin/inspections/:id
/admin/templates
/admin/templates/:id
/admin/invitations
/admin/media
/admin/reports
/admin/notifications
/admin/storage
/admin/settings
/admin/audit-logs
Dashboard statistics
Display:

Total inspections.

Today's inspections.

This week's inspections.

This month's inspections.

Move-in inspections.

Move-out inspections.

Draft inspections.

Submitted inspections.

Archived inspections.

Pending emails.

Failed emails.

Pending reports.

Failed reports.

Total images.

Total videos.

Storage usage.

Integration health.

Display statistics using efficient aggregated reads.

Do not repeatedly fetch every media file or submission on each dashboard render.

Inspection listing
Columns:

Reference number.

Customer name.

Property address.

Inspection type.

Inspection date.

Submission date.

Media count.

Inspection status.

Report status.

Email status.

Actions.

Features:

Server-side pagination.

Search.

Date range filtering.

Inspection type filtering.

Status filtering.

Sorting.

Reset filters.

Empty states.

Loading states.

Refresh functionality.

Selected-record export.

Inspection details page
Tabs or sections:

Overview.

Customer details.

Property information.

Room inspections.

Images.

Videos.

Signatures.

PDF report.

Notification history.

Activity history.

Display the full inspection exactly as submitted.

Do not display only partial customer data.

Administrative actions
View inspection.

Update administrative review status.

Add internal notes.

Open Google Drive folder.

Download image.

Download video.

Download signature.

Download PDF report.

Download complete inspection.

Export data.

Regenerate report.

Retry notification.

Archive inspection.

Restore archived inspection.

Historical customer answers should remain immutable.

If corrections are necessary, use a revision or amendment workflow with audit history.

17. GOOGLE DRIVE AND LOCAL DOWNLOAD FUNCTIONALITY
This is a mandatory client requirement.

The administrator must be able to download everything to their local computer.

Provide three download methods.

METHOD 1: Google Drive folder
Provide an Open in Google Drive button for every inspection.

The administrator can:

Open the corresponding private Google Drive folder.

View all files.

Select the folder.

Download it as a ZIP using Google Drive.

Extract the files locally.

Open images, videos, reports and structured data offline.

This is the preferred method for large inspection packages because it avoids unnecessary backend bandwidth.

METHOD 2: Individual file downloads
Allow the administrator to download:

Individual images.

Videos.

Signatures.

Reports.

Submission JSON.

CSV exports.

Use authenticated Google Drive links or authenticated backend download endpoints.

Validate file ownership before serving files.

Do not accept arbitrary Drive file IDs from the frontend without checking the corresponding authorized submission.

METHOD 3: Complete inspection ZIP
Implement an optional bounded streaming ZIP download using an open-source package such as Archiver.

ZIP contents:

INS-REFERENCE.zip
    Inspection_Report.pdf
    Customer_Data.json
    Inspection_Data.csv
    Images/
    Videos/
    Signatures/
    Manifest.json
Do not load the entire ZIP into memory.

Do not permanently store duplicate ZIP files on the backend.

Stream files sequentially with bounded resource usage.

Apply a configurable maximum ZIP size.

If the package is too large or the hosting environment cannot reliably stream it, direct the administrator to Google Drive's native folder-download feature.

The Google Drive folder download must remain available even when the ZIP endpoint is disabled.

The downloaded package must contain enough human-readable information for the administrator to review the inspection without needing access to the application.

18. PDF REPORT GENERATION
Use PDFKit.

Generate a professional property inspection report.

Include:

Business logo.

Business name.

Business contact information.

Inspection reference number.

Report version.

Inspection type.

Inspection date.

Submission date.

Customer information.

Property information.

Inspector details.

Room-wise inspection answers.

Condition summaries.

Damage descriptions.

Comments.

Selected inspection photographs.

Utility readings.

Signatures.

Declarations.

Page numbers.

Report generation timestamp.

Supporting media index.

Handle:

Long text.

Multiple pages.

Large numbers of inspection items.

Unicode text.

International addresses.

Image aspect ratios.

Page breaks.

Missing optional images.

Large media collections.

Empty fields.

Multiple signatures.

Do not embed video binaries inside the PDF.

Instead, include video file names and secure media references.

Avoid embedding every full-resolution photograph into the report.

Use suitable thumbnails or selected images while preserving original media separately.

Save the generated PDF to the corresponding Google Drive Reports folder.

Report generation must not depend on persistent server storage.

Generate reports using bounded streams or temporary files with cleanup.

Implement:

Report status.

Retry.

Regeneration.

Version history where necessary.

Safe handling of partial generation failures.

Do not overwrite the only existing valid report until its replacement has been generated successfully.

19. EXPORT FUNCTIONALITY
Implement:

Single inspection CSV.

Selected inspections CSV.

Filtered inspection list CSV.

Complete authorized submission export.

JSON data export.

Excel-compatible export.

Where native XLSX export is implemented, use a maintained open-source library with a compatible license.

CSV exports must support:

UTF-8.

Proper escaping.

International text.

Newline handling.

Spreadsheet formula-injection protection.

Do not export confidential operational secrets, OAuth tokens, session hashes or private system configuration.

Use efficient, bounded exports for large datasets.

Allow administrators to open the underlying client-owned Google Sheet for authorized business reporting.

20. STORAGE MANAGEMENT AND COST CONTROL
A standard Google account currently provides up to 15 GB of shared free storage.

Implement a storage dashboard.

Display:

Account storage limit when available.

Account storage used.

Remaining storage.

Application storage usage.

Image storage.

Video storage.

PDF storage.

Temporary upload storage.

Storage used by individual inspections.

Estimated remaining inspection capacity.

Default storage thresholds
70%: Warning.

85%: High usage.

95%: Critical usage.

Reserve a configurable safety margin, initially 1 GB, for account operations and pending reports.

Before accepting uploads:

Check the configured application budget.

Check available Google Drive storage when retrievable.

Account for concurrent upload reservations.

Account for expected file sizes.

Reject uploads that cannot fit safely.

Do not rely exclusively on the browser's declared file size.

Enforce actual bytes received.

If quota information cannot be retrieved, use conservative fail-safe behavior.

Storage cleanup
Implement cleanup for:

Expired upload sessions.

Abandoned temporary files.

Incomplete uploads.

Failed report intermediates.

Never automatically delete completed inspections.

Provide a safe administrator-controlled archival workflow:

Select an inspection.

Download the full package.

Verify that the local archive opens correctly.

Confirm retention obligations are satisfied.

Explicitly authorize media deletion.

Record the action in audit logs.

Explain Google Drive Trash behavior.

Warn that trashed files may continue to consume storage until permanently removed.

Do not represent a metadata-only archived record as a fully recoverable inspection after its media has been deleted.

Free-tier controls
Track:

Daily submission count.

Daily uploaded bytes.

Google API request volume.

Email attempts.

Export bandwidth.

Report generation attempts.

Storage reservations.

Use conservative configurable defaults.

Verify current official free-tier conditions for Google APIs, Cloudflare Pages and Render before deployment.

Remain in Google's no-cost Standard Tier.

Disable automatic paid upgrades.

If the system approaches a free-tier limit, reduce processing or stop accepting new operations rather than silently generating charges.

21. REST API DESIGN
Use a versioned REST API.

Base path:

/api/v1
Public APIs
GET    /api/v1/public/config
GET    /api/v1/public/templates/active
POST   /api/v1/public/invitations/validate

POST   /api/v1/public/submissions
GET    /api/v1/public/submissions/:id/status
PATCH  /api/v1/public/submissions/:id/draft

POST   /api/v1/public/submissions/:id/uploads
PUT    /api/v1/public/submissions/:id/uploads/:uploadId/chunk
GET    /api/v1/public/submissions/:id/uploads/:uploadId/status
POST   /api/v1/public/submissions/:id/uploads/:uploadId/complete
DELETE /api/v1/public/submissions/:id/uploads/:uploadId

POST   /api/v1/public/submissions/:id/finalize
Public submission endpoints must require the corresponding secure submission-session token after session creation.

A UUID alone is not authorization.

Authentication APIs
GET  /api/v1/auth/google
GET  /api/v1/auth/google/callback
GET  /api/v1/auth/me
POST /api/v1/auth/logout
Admin APIs
GET    /api/v1/admin/dashboard
GET    /api/v1/admin/submissions
GET    /api/v1/admin/submissions/:id
PATCH  /api/v1/admin/submissions/:id/status
POST   /api/v1/admin/submissions/:id/notes
POST   /api/v1/admin/submissions/:id/archive
POST   /api/v1/admin/submissions/:id/restore

GET    /api/v1/admin/submissions/:id/media
GET    /api/v1/admin/media/:id/download

GET    /api/v1/admin/submissions/:id/report
POST   /api/v1/admin/submissions/:id/report/regenerate
GET    /api/v1/admin/submissions/:id/download

GET    /api/v1/admin/templates
POST   /api/v1/admin/templates
GET    /api/v1/admin/templates/:id
PATCH  /api/v1/admin/templates/:id
POST   /api/v1/admin/templates/:id/publish

GET    /api/v1/admin/invitations
POST   /api/v1/admin/invitations
POST   /api/v1/admin/invitations/:id/revoke

GET    /api/v1/admin/notifications
POST   /api/v1/admin/notifications/:id/retry

GET    /api/v1/admin/storage
GET    /api/v1/admin/settings
PATCH  /api/v1/admin/settings
GET    /api/v1/admin/audit-logs

POST   /api/v1/admin/exports
POST   /api/v1/admin/maintenance/process
POST   /api/v1/admin/maintenance/reconcile
Health endpoints
GET /health
GET /ready
Public health responses must not reveal confidential configuration.

Detailed integration diagnostics must require administrator authorization.

Response format
Successful response:

{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "requestId": "unique-request-id"
}
Error response:

{
  "success": false,
  "message": "User-friendly error message",
  "errorCode": "VALIDATION_ERROR",
  "requestId": "unique-request-id"
}
Use appropriate HTTP status codes.

Handle:

400 Bad Request.

401 Unauthorized.

403 Forbidden.

404 Not Found.

409 Conflict.

413 Payload Too Large.

415 Unsupported Media Type.

422 Unprocessable Entity.

429 Too Many Requests.

500 Internal Server Error.

503 Service Unavailable.

Use Retry-After where appropriate.

Generate OpenAPI documentation.

Do not expose administrative API documentation publicly in production unless explicitly approved.

22. FRONTEND UI/UX DESIGN
The application must look like it was designed by a professional human developer and UI/UX designer.

Do not produce a generic AI-generated dashboard.

Visual direction
Minimal.

Clean.

Professional.

Property-management oriented.

Modern but not unnecessarily decorative.

Spacious layouts.

Clear typography.

White and neutral backgrounds.

Configurable brand accent color.

Subtle borders.

Minimal shadows.

No unnecessary gradients.

No glassmorphism.

No excessive animations.

No oversized cards.

No decorative icons that reduce usability.

Public form design
Desktop:

Centered form container.

Branded header.

Clear progress navigation.

Organized inspection sections.

Responsive two-column fields where appropriate.

Sticky navigation when useful.

Clear validation messages.

Mobile:

Single-column layout.

Large touch targets.

Simple upload controls.

Expandable room sections.

Accessible signature pad.

Sticky Next and Previous buttons where appropriate.

No horizontal overflow.

No overlapping elements.

No content hidden behind mobile browser controls.

Form usability
Implement:

Field-level validation.

Clear required-field indicators.

Error summary.

Automatic scrolling to the first invalid field.

Conditional field visibility.

Previous and Next navigation.

Step completion indicators.

Upload progress.

Network interruption messaging.

Confirmation before discarding unsaved changes.

Accurate success and error states.

Store sensitive drafts on the server when enabled.

Do not persist customer personal information in localStorage by default.

Do not store media blobs indefinitely in the browser without explicit consent.

Admin design
Implement:

Responsive sidebar.

Header.

Dashboard statistics.

Filterable tables.

Inspection details.

Media gallery.

Storage monitoring.

Template editor.

Audit log view.

Settings.

Use consistent reusable components.

Accessibility
Target WCAG 2.2 AA where applicable.

Implement:

Keyboard navigation.

Visible focus states.

Semantic HTML.

Accessible labels.

Appropriate ARIA attributes.

Sufficient color contrast.

Screen-reader friendly validation.

Accessible modal dialogs.

Reduced-motion support.

23. BACKEND SECURITY REQUIREMENTS
Apply OWASP security principles.

Protect against:

XSS.

CSRF.

Insecure direct object references.

Broken access control.

OAuth token leakage.

Session hijacking.

Spreadsheet formula injection.

CSV injection.

Email header injection.

Path traversal.

Request replay.

File upload attacks.

Oversized request attacks.

Storage abuse.

Automated spam submissions.

Denial-of-service abuse.

Sensitive information exposure.

Open redirects.

SSRF.

Prototype pollution.

Malicious dependency vulnerabilities.

Implement:

Helmet.

Content Security Policy.

Strict transport security where appropriate.

X-Content-Type-Options.

Referrer Policy.

Permissions Policy.

Strict CORS allowlists.

Bounded request bodies.

File-specific upload limits.

Input schemas.

Output escaping.

Central error middleware.

Request IDs.

Authentication middleware.

Role authorization.

Resource ownership validation.

Cryptographically secure session tokens.

Server-side secret management.

Safe logging.

Dependency vulnerability checks.

Configure Express trust proxy correctly for the actual Render deployment.

Do not blindly trust arbitrary X-Forwarded-For headers.

Do not treat CORS as authentication.

Public form abuse protection
Implement:

Honeypot fields.

Reasonable completion-time validation.

Session-level quotas.

Per-IP rate limiting as a supplementary control.

Global submission limits.

Global byte limits.

Concurrent upload limits.

Expiring invitation codes.

Prefer invitation-only inspection links for production if customers are known in advance.

If unrestricted public submissions are required, optionally integrate Cloudflare Turnstile Free with server-side verification.

Do not assume CAPTCHA alone prevents storage abuse.

In-memory rate limiting is supplementary and resets on restart.

Persist critical usage limits.

Clearly disclose remaining denial-of-service and quota-exhaustion risks on free infrastructure.

Confidential information
Never expose:

Google client secret.

Google refresh token.

Google access token.

Session signing secret.

Encryption key.

Private Google Drive credentials.

Internal database identifiers unnecessarily.

Internal stack traces.

OAuth authorization codes.

Full raw request bodies containing customer information.

Signature images in logs.

Do not commit .env files.

Implement secret scanning before release.

24. PRIVACY AND DATA PROTECTION
The system processes personal information and property inspection evidence.

Implement:

Privacy policy page.

Data collection notice.

Consent capture.

Purpose limitation.

Private file permissions.

Configurable retention policies.

Administrative deletion procedures.

Audit history.

Secure local backups.

Controlled access to downloaded records.

Collect only necessary information.

Do not collect government IDs, financial account details or unrelated sensitive information unless explicitly required and separately approved.

Do not send customer media to external AI, analytics or image-processing services.

Do not use invasive tracking.

Confirm jurisdiction-specific privacy and retention requirements with the client before production launch.

Do not claim legal compliance certifications without verification.

25. PROJECT DIRECTORY STRUCTURE
Use a maintainable TypeScript monorepo.

property-inspection-system/
    apps/
        web/
            src/
                app/
                assets/
                components/
                    common/
                    forms/
                    inspection/
                    media/
                    admin/
                pages/
                    public/
                    admin/
                features/
                    auth/
                    inspections/
                    templates/
                    uploads/
                    notifications/
                    storage/
                hooks/
                layouts/
                services/
                stores/
                utils/
                types/
                validation/
                routes/
                styles/
            public/
            package.json
            vite.config.ts
            tsconfig.json

        api/
            src/
                config/
                controllers/
                routes/
                middleware/
                modules/
                    auth/
                    submissions/
                    inspections/
                    uploads/
                    media/
                    templates/
                    invitations/
                    google-drive/
                    google-sheets/
                    gmail/
                    reports/
                    notifications/
                    exports/
                    storage/
                    settings/
                    audit/
                    maintenance/
                repositories/
                services/
                jobs/
                errors/
                security/
                utils/
                types/
                app.ts
                server.ts
            scripts/
                setup-google.ts
                authorize-google.ts
                verify-integrations.ts
                migrate-schema.ts
                process-queue.ts
                reconcile-submissions.ts
            tests/
            package.json
            tsconfig.json

    packages/
        shared/
            src/
                schemas/
                constants/
                types/
                validation/
                utilities/

    tests/
        e2e/
        integration/
        fixtures/

    deployment/
        render.yaml
        cloudflare/
        optional-apps-script/

    docs/
        ARCHITECTURE.md
        REFERENCE_REQUIREMENTS.md
        DATABASE_SCHEMA.md
        API_DOCUMENTATION.md
        GOOGLE_SETUP.md
        OAUTH_SETUP.md
        DEPLOYMENT.md
        ADMIN_GUIDE.md
        SECURITY.md
        PRIVACY.md
        BACKUP_RECOVERY.md
        TROUBLESHOOTING.md
        FREE_TIER_LIMITATIONS.md
        TEST_REPORT.md
        CLIENT_HANDOVER.md

    .github/
        workflows/

    .env.example
    .gitignore
    package.json
    package-lock.json
    README.md
Adapt the structure where necessary, but maintain clear separation of concerns.

Avoid unnecessary abstractions and overengineering.

26. ENVIRONMENT CONFIGURATION
Create a complete .env.example.

Backend:

NODE_ENV=development
PORT=3000

PUBLIC_FRONTEND_URL=
ADMIN_APP_URL=
ALLOWED_ORIGINS=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
GOOGLE_REFRESH_TOKEN=

GOOGLE_LOGIN_CLIENT_ID=
GOOGLE_LOGIN_CLIENT_SECRET=
GOOGLE_LOGIN_REDIRECT_URI=

GOOGLE_DRIVE_ROOT_FOLDER_ID=
GOOGLE_SHEET_ID=

ADMIN_EMAIL=
ADMIN_GOOGLE_SUBJECT=
ADMIN_NOTIFICATION_EMAIL=

SESSION_SECRET=
SESSION_ENCRYPTION_KEY=
UPLOAD_TOKEN_SECRET=
MAINTENANCE_SECRET=

MAX_IMAGE_SIZE_MB=5
MAX_VIDEO_SIZE_MB=20
MAX_IMAGES_PER_SUBMISSION=30
MAX_VIDEOS_PER_SUBMISSION=3
MAX_TOTAL_UPLOAD_MB=60

MAX_DAILY_SUBMISSIONS=30
MAX_DAILY_EMAILS=50
MAX_DAILY_UPLOAD_MB=1000

STORAGE_WARNING_PERCENT=70
STORAGE_CRITICAL_PERCENT=95
STORAGE_RESERVED_MB=1000

UPLOAD_SESSION_TTL_HOURS=24
EMAIL_MAX_ATTEMPTS=5
REPORT_MAX_ATTEMPTS=5

CUSTOMER_CONFIRMATION_EMAIL_ENABLED=false
INVITATION_ONLY_MODE=true

TURNSTILE_ENABLED=false
TURNSTILE_SECRET_KEY=

APP_TIMEZONE=UTC
LOG_LEVEL=info
Frontend:

VITE_API_BASE_URL=
VITE_APP_NAME=
VITE_TURNSTILE_SITE_KEY=
Validate required environment variables on application startup.

Fail safely when required configuration is missing.

Never include confidential variables in the Vite frontend environment.

Generate secure random secrets using supported cryptographic mechanisms.

Do not use placeholder secrets in production.

27. AUTOMATED GOOGLE RESOURCE SETUP
Implement:

npm run setup:google
The setup command must:

Validate the environment configuration.

Verify the authorized Google account.

Verify required OAuth scopes.

Create the Google Drive root folder if necessary.

Create required subfolders.

Create the Google Sheets database if necessary.

Create database tabs.

Initialize headers.

Initialize default settings.

Create the default inspection template.

Register the authorized administrator.

Verify read and write access.

Display the resource IDs required for configuration.

Do not automatically send emails without administrator approval.

Running setup multiple times must not create duplicate resources.

Use persistent configuration and safe resource identification.

Provide:

npm run verify:integrations
Verify:

Drive authorization.

Sheets authorization.

Resource existence.

Required scopes.

Storage availability.

Database schema.

Gmail authorization configuration.

Any real test email must require explicit administrator approval.

Provide a test environment separated from production data.

28. LOGGING AND ERROR HANDLING
Use structured logging.

Log:

Request ID.

HTTP method.

Route template.

Status code.

Execution duration.

Sanitized integration error.

Job identifier.

Submission identifier where appropriate.

Do not log raw confidential user data.

Implement centralized error handling.

Provide user-friendly messages such as:

The selected file exceeds the allowed size.

This video format is not supported.

Your upload was interrupted. Please retry.

The server is starting. Your information has not been lost.

The inspection has already been submitted.

Storage is temporarily unavailable.

This inspection session has expired.

Your inspection was received successfully.

Handle Google API failures consistently.

Use retryable error classification for:

HTTP 429.

HTTP 503.

Temporary network failures.

Explicit quota-related failures.

Use bounded retries with exponential backoff and jitter.

Never retry indefinitely.

29. PERFORMANCE OPTIMIZATION
Design for free hosting resource constraints.

Implement:

Route-level code splitting.

Lazy loading.

Paginated APIs.

Efficient Google Sheets batch reads.

Short-lived safe caching.

Lazy media previews.

Thumbnail generation.

Streaming downloads.

Bounded upload concurrency.

Bounded job processing.

Request timeouts.

Resource cleanup.

Graceful shutdown.

Abort handling.

Avoid:

Loading every submission into browser memory.

Loading every video on page render.

Unbounded Promise.all operations.

Large in-memory buffers.

Expensive synchronous operations.

Polling Google APIs unnecessarily.

Duplicate PDF generation.

Unnecessary media copies.

Server-side video transcoding.

Handle Render cold starts gracefully.

Use actual deployed tests to validate memory usage and large upload behavior.

Do not guarantee a specific capacity without measurement.

30. FREE DEPLOYMENT
STEP 1: GitHub
Create a client-owned GitHub repository.

Ensure:

Source code is complete.

Dependencies are locked.

Secrets are excluded.

Documentation is committed.

Production and test configurations are separated.

STEP 2: Google Cloud
Under the client's Google account:

Create a Google Cloud project.

Enable Google Drive API.

Enable Google Sheets API.

Enable Gmail API.

Configure Google Auth Platform.

Configure appropriate audience and publishing status.

Create OAuth credentials.

Configure exact redirect URLs.

Complete administrator authorization.

Obtain and securely configure required credentials.

Confirm the project remains in the no-cost tier.

Do not enable billing automatically.

STEP 3: Render backend
Deploy a Free Web Service.

Configure:

Node.js runtime.

Build command.

Start command.

Health check route.

Environment variables.

Production configuration.

Automatic HTTPS.

Example build command:

npm ci && npm run build
Example start command:

npm run start:api
Ensure the build includes the private React admin frontend.

Serve administrative frontend routes through Express.

Prevent SPA routing from intercepting API routes.

Commit an appropriate Render configuration file that uses free resources only.

Do not configure paid disks, cron services or workers.

Treat the filesystem as ephemeral.

Verify the current free service terms and bandwidth allowances.

STEP 4: Cloudflare Pages frontend
Deploy the React public frontend.

Configure:

Repository connection.

Framework preset where appropriate.

Build command.

Correct output directory.

Public API URL.

SPA fallback.

Security headers.

Production environment.

Use the free pages.dev URL.

Do not add paid Workers, storage products or domains unless separately approved.

STEP 5: Integration
Verify:

Frontend-to-backend communication.

Production CORS configuration.

Public form access.

Google OAuth callback.

Private admin login.

Drive uploads.

Sheets persistence.

PDF generation.

Gmail notifications.

Local downloads.

Cold-start behavior.

STEP 6: Production acceptance
Perform authorized end-to-end testing using a test inspection.

Verify actual:

Google Drive files.

Google Sheets rows.

Received email.

Generated PDF.

Downloaded inspection package.

Administrative permissions.

Do not report deployment as completed if account access or authorization has not been provided.

Provide exact deployment steps for remaining manual actions.

31. TESTING REQUIREMENTS
After implementation, act as a senior QA automation engineer.

Do not stop after writing source code.

Create and execute a comprehensive test suite.

Unit tests
Cover:

Input validation.

Form template validation.

Conditional field rules.

Reference generation.

File size validation.

File type validation.

Storage reservation calculations.

Email template escaping.

CSV escaping.

OAuth authorization checks.

Session expiration.

Retry classification.

Submission state transitions.

Duplicate job prevention.

Integration tests
Cover:

REST endpoints.

Authentication middleware.

Authorization middleware.

Google Sheets repository.

Google Drive integration.

Gmail integration.

Submission persistence.

Upload session handling.

Resumable upload logic.

Report generation.

Queue processing.

Archive functionality.

Use mocked Google integrations for deterministic automated testing.

Also execute authorized tests against dedicated real Google test resources.

Clearly distinguish mocked tests from actual integration tests.

End-to-end tests
Use Playwright.

Test:

Open the customer form.

Complete personal information.

Complete property information.

Add room inspection details.

Upload photographs.

Upload videos.

Provide signatures.

Review information.

Submit.

Verify success and reference number.

Sign in as an authorized test administrator.

Find the inspection.

View complete details.

Preview media.

Download the report.

Open Google Drive folder.

Download the inspection package.

Verify notification status.

Do not automate Google account password entry or bypass Google authentication security.

Use an authorized test session or an appropriate manual OAuth test procedure.

Failure scenarios
Test:

Internet disconnect during upload.

Upload interruption.

Duplicate upload requests.

Duplicate Submit clicks.

Invalid submission-session token.

Expired invitation.

Expired upload session.

File too large.

Invalid MIME type.

Incorrect file signature.

Corrupted file.

Browser refresh.

Browser close.

Backend restart.

Render cold start.

Google access token expiry.

Revoked refresh token.

Google Drive quota exhausted.

Google Sheets API quota exhausted.

Gmail quota exhausted.

Email API timeout after possible acceptance.

PDF generation failure.

Missing folder.

Missing spreadsheet.

Invalid sheet schema.

Permission denied.

Partial submission persistence.

Missing queue record.

Concurrent submissions.

Failed cleanup.

Test recovery after interruptions at every important submission state transition.

Security tests
Test:

Unauthorized administrative access.

IDOR.

Access to another customer's submission.

Access to another customer's upload session.

Arbitrary Drive file download.

XSS payloads.

CSRF.

Formula injection.

CSV injection.

Invalid OAuth callback.

Malicious file names.

Path traversal.

Header injection.

Unauthorized email recipient manipulation.

Upload byte-limit bypass attempts.

Replay attacks.

Expired session access.

Rate-limit behavior.

Unexpected object fields.

Public access to private files.

Use safe test fixtures and authorized environments.

Responsive tests
Test:

320px.

375px.

390px.

430px.

768px.

1024px.

1440px.

1920px.

Verify:

No horizontal scrolling.

Proper field alignment.

Working mobile uploads.

Touch signature functionality.

Accessible navigation.

Readable tables.

No overlapping buttons.

No broken layouts.

Test Chrome, Firefox and WebKit through Playwright where available.

Perform real mobile Safari and Android Chrome checks when devices are available.

Regression testing
After every critical bug fix, rerun relevant tests.

Provide a final test report including:

Tests executed.

Tests passed.

Tests failed.

Tests skipped.

Mocked integrations.

Real integrations verified.

Remaining issues.

Remaining manual acceptance tests.

Do not falsely claim 100% test coverage or zero bugs.

32. CI/CD AND CODE QUALITY
Configure free GitHub Actions usage where available.

CI workflow:

Install locked dependencies.

Run TypeScript type checking.

Run ESLint.

Run formatting checks.

Run unit tests.

Run integration tests with mocks.

Build frontend.

Build backend.

Check dependencies.

Report failures.

Provide commands:

npm install
npm run dev
npm run build
npm run start:api
npm run lint
npm run typecheck
npm run test
npm run test:unit
npm run test:integration
npm run test:e2e
npm run setup:google
npm run verify:integrations
Follow:

DRY principles.

SOLID principles where beneficial.

Clear naming.

Separation of concerns.

Reusable components.

Consistent error handling.

Strict TypeScript.

Minimal dependency footprint.

Do not suppress TypeScript errors using unnecessary any types or unsafe casts.

Do not leave critical TODO comments.

Do not leave dummy buttons or fake API responses.

Remove unused files, imports and dependencies.

33. BACKUP AND DISASTER RECOVERY
Implement a documented backup strategy.

The administrator must be able to:

Download individual inspection folders.

Download complete inspection manifests.

Export Google Sheets records.

Export application settings.

Export form template versions.

Preserve PDF reports.

Store local backup copies.

Do not automatically duplicate every media file inside the same Google account because that consumes additional storage.

Provide a backup verification checklist.

Document recovery scenarios:

Accidental spreadsheet deletion.

Accidental folder deletion.

Deleted media.

Lost backend environment configuration.

Revoked OAuth credentials.

Render service deletion.

Cloudflare deployment deletion.

GitHub repository restoration.

Restoring from local inspection backups.

Provide a reconstruction utility that can rebuild submission indexes from available canonical Drive manifests.

Do not claim complete disaster recovery is possible if the original files and all backups have been permanently deleted.

34. CLIENT HANDOVER
The final project must be owned by the client.

Deliver:

Client-owned GitHub repository.

Client-owned Google Cloud project.

Client-owned Google Drive folders.

Client-owned Google Sheets database.

Client-owned Render project.

Client-owned Cloudflare Pages project.

Production customer website URL.

Private administrator dashboard URL.

Complete source code.

Environment configuration guide.

Deployment documentation.

Administrator user guide.

Storage management guide.

Email filtering instructions.

Backup and recovery guide.

Security documentation.

Testing report.

Known limitations.

Never request or store the client's Google account password.

Use official OAuth authorization and secure client-controlled account setup.

Provide a nontechnical administrator guide explaining how to:

Sign in.

View new submissions.

Open inspection details.

View uploaded images and videos.

Download inspection reports.

Open Google Drive.

Download an entire inspection folder.

Extract files locally.

Search previous submissions.

Export records.

Monitor storage.

Retry failed notifications.

Archive old inspections.

Reconnect Google authorization if required.

35. PRODUCTION ACCEPTANCE CHECKLIST
Do not declare the application complete until the following requirements are implemented and verified as far as the available environment permits.


Public inspection website works.


Mobile layout works.


Desktop layout works.


Configurable inspection templates work.


All required form validations work.


Image upload works.


Video upload works.


File restrictions work.


Upload retries work.


Signature capture works.


Complete inspection review works.


Duplicate submissions are controlled.


Customer information persists correctly.


Google Drive folders are created correctly.


All uploaded files remain private.


Google Sheets records are correct.


Submission manifests are stored correctly.


Partial failures can be reconciled.


Admin Google login works.


Unauthorized admin access is blocked.


Dashboard statistics work.


Inspection search and filters work.


Complete inspection details are visible.


Images can be reviewed.


Supported videos can be played.


Individual files can be downloaded.


Complete Google Drive folders can be downloaded.


PDF reports generate correctly.


CSV exports work.


Email notifications work.


Email failures do not lose submissions.


Pending notifications are recoverable.


Storage limits are enforced.


Archiving works.


Audit logs work.


Secrets are protected.


Security tests are executed.


Automated tests are executed.


Free deployment configuration is complete.


Client handover documentation is complete.


No mandatory paid services are introduced.


All remaining production limitations are documented.

Mark unchecked items honestly.

Do not mark functionality as verified based solely on code inspection.

36. DEVELOPMENT EXECUTION PLAN
Execute development in the following order.

Phase 1: Discovery
Inspect existing repository.

Inspect reference website.

Identify business requirements.

Verify official free-tier documentation.

Document architecture and assumptions.

Phase 2: Foundation
Initialize monorepo.

Configure TypeScript.

Configure frontend.

Configure backend.

Configure validation.

Configure shared types.

Configure environment validation.

Configure logging and security.

Phase 3: Google integrations
Implement Google OAuth.

Implement Drive service.

Implement Sheets service.

Implement Gmail service.

Implement resource setup.

Implement integration verification.

Phase 4: Customer application
Implement inspection form.

Implement dynamic templates.

Implement room-wise questions.

Implement media uploads.

Implement signatures.

Implement review.

Implement submission persistence.

Phase 5: Administrator application
Implement Google login.

Implement authorization.

Implement dashboard.

Implement inspection listing.

Implement inspection details.

Implement templates.

Implement invitations.

Implement settings.

Implement storage monitoring.

Phase 6: Reports and notifications
Implement PDF reports.

Implement download functionality.

Implement CSV exports.

Implement email templates.

Implement persistent email queue.

Implement reconciliation.

Implement maintenance routines.

Phase 7: Security
Audit public endpoints.

Audit private endpoints.

Audit upload limits.

Audit authorization.

Audit Google credentials.

Audit privacy.

Audit dependencies.

Phase 8: Quality assurance
Execute unit tests.

Execute integration tests.

Execute browser tests.

Execute failure recovery tests.

Fix discovered defects.

Rerun regression tests.

Phase 9: Deployment
Prepare production builds.

Prepare Render configuration.

Prepare Cloudflare configuration.

Verify environment setup.

Deploy when authorized access is available.

Execute production smoke tests.

Phase 10: Final audit and handover
Review all requirements.

Review remaining risks.

Review quota restrictions.

Verify client ownership.

Complete documentation.

Deliver final implementation report.

Continue through the phases without unnecessarily stopping after each phase.

Only request clarification when an essential business decision, account authorization or missing requirement prevents safe implementation.

Use sensible documented defaults for noncritical decisions.

Do not invent account credentials or claim unavailable account access.

37. FINAL CODING AGENT INSTRUCTIONS
You are not simply generating code.

You are responsible for delivering a maintainable, secure and usable production application.

Before declaring completion:

Inspect the complete codebase.

Identify missing requirements.

Identify broken frontend interactions.

Identify backend bugs.

Identify Google integration issues.

Identify security vulnerabilities.

Identify data-loss scenarios.

Identify duplicate submission scenarios.

Identify quota-exhaustion scenarios.

Identify memory and performance problems.

Identify mobile usability problems.

Fix discovered issues.

Execute regression tests.

Document all remaining limitations.

Do not use fake integrations in the production configuration.

Do not silently disable important features to make tests pass.

Do not replace failing functionality with placeholders.

Do not leave incomplete security controls.

Do not claim that free hosting guarantees 24/7 availability.

Do not claim that emails can never go to spam.

Do not claim that Google Drive storage is unlimited.

Do not claim the application is 100% bug-free.

The final deliverable must be the strongest practical production implementation achievable within the client's zero-cost infrastructure requirement.

Final response format
When implementation is complete, provide:

Executive implementation summary.

Complete feature list.

Project architecture.

Files created and modified.

Database and Drive structure.

Google API configuration.

Security controls.

Test execution results.

Bugs discovered and fixed.

Deployment instructions.

Actual deployment status.

Administrator access instructions.

Remaining manual configuration.

Remaining technical limitations.

Free-tier usage and cost breakdown.

Final production-readiness assessment.

Start by inspecting the repository and reference application, then implement the complete system.

Do not merely respond with a proposed implementation plan. Begin actual development.