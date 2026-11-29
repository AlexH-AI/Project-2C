import type { MessageKey } from './vi';

/**
 * An English message with a count (ADR-0018 §9): `one` for 1, `other` for any other number,
 * picked by the message's one count slot (`COUNT_SLOTS`). A message with two counts takes no
 * plural form: word it without a noun after each count, or split it into keys.
 */
export interface PluralMessage {
  readonly one: string;
  readonly other: string;
}

/** The English catalogue: the keys of `vi.ts` only, so a key it does not know fails typecheck. */
export type EnglishMessages = Partial<Record<MessageKey, string | PluralMessage>>;

/**
 * English UI strings (ADR-0018 §9), translated screen by screen (G-12 … G-16) in the terms of
 * `CONTEXT.md` § Thuật ngữ tiếng Anh. A key missing here shows its Vietnamese; `en.test.ts` lists
 * them, and their number only goes down. Settings offers English once none is missing (G-16).
 */
export const en: EnglishMessages = {
  'nav.group.manage': 'Manage',
  'screen.overview': 'Overview',
  'screen.appointments': 'Appointments',
  'screen.customers': 'Customers',
  'screen.customer': 'Customer profile',
  'screen.forecast': 'Forecast',
  'screen.reports': 'Reports',
  'screen.team': 'Team management',
  'screen.settings': 'Settings',
  'scope.label': 'View',
  'scope.pill': 'View: {name}',
  'scope.everyTeam': 'All teams',
  'scope.teamName': 'Team {name}',
  'scope.rmName': 'RM {name}',
  'scope.rmCount': '{rm} RM',
  'scope.viewingRm': 'Team {team} → {rm}',
  'nameMask.button': 'Hide names',
  'nameMask.on': 'Names hidden',
  'nameMask.onTitle': 'Names hidden · click to show them',
  'nameMask.onToast': 'Customer names hidden',
  'nameMask.onToastDetail': 'click the eye again to show them',
  'nameMask.offToast': 'Customer names shown again',
  'nameMask.dots': '•••',
  'nameMask.hidden': 'hidden',
  'palette.open': 'Search or run a command ({mod}K)',
  'palette.label': 'Command bar',
  'palette.placeholder': 'Find a customer, RM, screen or command…',
  'palette.group.customers': 'Customers',
  'palette.group.rms': 'RMs',
  'palette.group.screens': 'Go to',
  'palette.group.commands': 'Commands',
  'palette.kind.customer': 'Profile',
  'palette.kind.screen': 'Screen',
  'palette.kind.command': 'Command',
  'palette.kind.picked': '↵',
  'palette.command.appointment': 'New appointment…',
  'palette.command.customer': 'New customer…',
  'palette.command.team': 'New team…',
  'palette.command.export': 'Export Reports of {month} to Excel',
  'palette.command.backup': 'Back up now',
  'palette.command.mask': 'Hide / show customer names',
  'palette.words.appointment': 'book',
  'palette.words.customer': 'add customer',
  'palette.words.team': 'create team',
  'palette.words.export': 'file',
  'palette.words.backup': 'backup',
  'palette.words.mask': 'hide names',
  'palette.none': 'No customer, RM, screen or command matches "{text}"',
  'palette.noneNext':
    'Type a name, accents optional, or a customer ID such as K-4H2N. Every customer is searched, whatever the view.',
  'palette.key.open': 'Enter',
  'palette.key.close': 'Esc',
  'palette.key.anywhere': '{mod}K',
  'palette.hint.pick': 'choose',
  'palette.hint.open': 'open',
  'palette.hint.close': 'close',
  'palette.hint.anywhere': 'open on any screen',
  'headsUp.title': 'Heads-up',
  'headsUp.label': 'Heads-up: {text}',
  'headsUp.due': 'due now',
  'headsUp.leftMinutes': { one: 'in {count} minute', other: 'in {count} minutes' },
  'headsUp.leftHours': { one: 'in {n} hour', other: 'in {n} hours' },
  'headsUp.leftHoursMinutes': 'in {n} h {count} min',
  'headsUp.allDay': 'today, no time set',
  'headsUp.dayOver': 'No more appointments today',
  'headsUp.nextOn': 'next {when}',
  'headsUp.none': 'No upcoming appointments',
  'headsUp.today': 'Today',
  'headsUp.todayMeta': {
    one: '{date} · {scope} · {count} appointment',
    other: '{date} · {scope} · {count} appointments',
  },
  'headsUp.todayNone': 'No appointments today.',
  'headsUp.todo': 'To do',
  'headsUp.unrecorded': {
    one: '{count} session with no outcome',
    other: '{count} sessions with no outcome',
  },
  'headsUp.unrecordedNone': 'Every session has its outcome.',
  'jobs.title': 'Background jobs',
  'jobs.none':
    'Nothing is running. Excel exports, backups and AI analyses show their progress here.',
  'jobs.running.export': 'Exporting Reports to Excel',
  'jobs.running.backup': 'Backing up',
  'jobs.running.ai': 'Running the AI analysis of {name}',
  'jobs.done.export': 'Exported {file}',
  'jobs.done.backup': 'Backed up at {time}',
  'jobs.done.ai': 'AI analysis of {name} done',
  'jobs.failed.export': 'Reports export to Excel did not finish',
  'jobs.failed.backup': 'Backup did not finish',
  'jobs.failed.ai': 'AI analysis of {name} did not finish',
  'jobs.retryHint': 'click to retry',
  'jobs.retry': 'Try again',
  'jobs.percent': '{value}%',
  'jobs.progress': 'Progress',
  'jobs.busy.export':
    'An export of Reports to Excel is running: run the command again once it is done.',
  'jobs.busy.backup': 'A backup is running: run the command again once it is done.',
  'jobs.busy.read': 'A backup file is being read: run the command again once it is read.',
  'dialog.close': 'Close dialog',
  'period.pick': 'Choose a period',
  'period.applies': 'A choice updates the numbers at once',
  'overview.mtdRange': '{range} (MTD)',
  // B3: the tiles of part B (mockup tong-quan.html #tiles) and the columns of Báo cáo, in the terms
  // of `CONTEXT.md` § Thuật ngữ tiếng Anh. The other tiles come with Tổng quan (G-12 … G-16).
  'overview.kpi.cancelled': 'Policies cancelled',
  'overview.kpi.net': 'Total policies',
  'overview.kpi.issuedFyp': 'Issued FYP',
  'overview.kpi.cancelledFyp': 'Cancelled FYP',
  'overview.kpi.cancelRate': 'Cancellation rate',
  'overview.kpiOpen': 'Open {label} in Reports',
  'overview.formula.revenue': 'Issued FYP {issued} − cancelled FYP {cancelled}',
  'overview.formula.net': '{issued} issued − {cancelled} cancelled',
  'overview.formula.cancelRate': '{cancelled} cancelled ÷ {issued} issued',
  'overview.formula.rf': {
    one: 'from {met} appointment met',
    other: 'from {met} appointments met',
  },
  'overview.formula.submitted': 'Policies with a submission date in the period',
  'overview.formula.caseSize': {
    one: 'Submitted FYP of {policies} policy',
    other: 'Submitted FYP of {policies} policies',
  },
  'overview.noIssued': '0 policies issued in the period · not compared',
  'overview.previousNoIssued': '— 0 policies issued in the previous period, not compared',
  // A money field (G-03b): the words of mockup ngon-ngu-tien-te.html #money, tied to the codes of
  // the reading (ADR-0018 §5); "whole cents" chosen by the Owner 14/11/2026.
  'money.read': '{amount} ({compact})',
  'money.placeholder': 'e.g. 500 Mil · 1.5 Bil',
  'money.placeholder.cents': 'e.g. 1,250.50 · 250K',
  'money.error.empty': 'Enter an amount.',
  'money.error.negative': 'Amounts cannot be negative.',
  'money.error.format': 'Could not read this amount. Type it like 1,500,000 or 1.5 Mil.',
  'money.error.format.cents': 'Could not read this amount. Type it like 1,250.50 or 250K.',
  'money.error.fraction': 'VNĐ amounts have no decimals.',
  'money.error.fraction.cents': 'Amounts must be whole cents.',
  // The cap of a fee (G-04), the mockup's sentence "Quá trần phí".
  'error.AMOUNT_TOO_LARGE': 'The maximum is {max} VNĐ.',
  'error.AMOUNT_TOO_LARGE.cents': 'The maximum is {max}.',
  // KPI tháng (D1): ten times the cap of a fee, named as the cap of a fee is (T-536).
  'error.TARGET_TOO_LARGE': 'The monthly target (KPI) is at most {max} VNĐ.',
  'error.TARGET_TOO_LARGE.cents': 'The monthly target (KPI) is at most {max}.',
  'error.INVALID_MONTH': 'The month is not valid.',
  // Cancelling a policy (B1a), in the terms of `CONTEXT.md` § Thuật ngữ tiếng Anh.
  'error.POLICY_NOT_ISSUED': 'Only an issued policy can be cancelled.',
  'error.POLICY_ALREADY_CANCELLED':
    'This policy was cancelled on {date}. Change the cancellation date or undo the cancellation in the policy’s Edit dialog.',
  'error.CANCELLED_BEFORE_ISSUED': 'The cancellation date is before the issue date {date}.',
  'error.POLICY_CANCELLED':
    'A policy cancelled on {date} needs an issue date on or before it. To clear the issue date, undo the cancellation first.',
  // B2: cancelling a policy (mockup huy-hd.html), in the terms of `CONTEXT.md` § Thuật ngữ tiếng Anh.
  'policies.cancelledCount': '{count} cancelled',
  'policies.cancel': 'Cancel policy',
  'policies.cancelLabel': 'Cancel the policy submitted {date} · {fyp}',
  'policies.issuedOn': 'Issued {date}',
  'policyStatus.cancelled': 'Cancelled {date}',
  'policyForm.cancelledDate': 'Cancellation date',
  'policyForm.undoCancel': 'Undo cancellation',
  'policyForm.keepCancel': 'Revert to {date}',
  'policyForm.notCancelled': 'not cancelled',
  'policyForm.undoneRead': 'The policy goes back to Issued on saving',
  'policyForm.cancelDaysAfter': {
    one: '{read} · {n} day after the issue',
    other: '{read} · {n} days after the issue',
  },
  'policyForm.cancelSameDay': '{read} · on the issue date',
  'policyForm.afterCancelled':
    '{date} is after the cancellation date {when}. Undo the cancellation first, or change the cancellation date.',
  'policyForm.issueCancelled':
    'A cancelled policy needs an issue date: type one on or before the cancellation date.',
  'policyForm.cancelledFypRead': '{read} · the cancelled FYP is this amount',
  'policyForm.metric.cancelled': 'Cancelled FYP',
  'policyForm.metric.revenue': 'Total FYP',
  'policyForm.count.cancelled': 'policies cancelled',
  'policyForm.countUp': '{month}: +1 {label}',
  'policyForm.countDown': '{month}: −1 {label}',
  'policyForm.cancelMoved': 'The cancellation moves from {from} to {to}',
  'policyForm.note.sameMonth': 'The issue and the issued FYP of {date} stay as they are.',
  'policyForm.note.otherMonth':
    'The policy still counts as issued in {month}: the figures of that month do not change.',
  'policyForm.note.undone':
    'The policy goes back to Issued. The app keeps no trace of this cancellation.',
  'policyForm.note.moved':
    'The figures of {month} do not change; those by day and by week follow the new date.',
  'cancelForm.sub': '{customer} · issued {date} · issued FYP {fyp}',
  'cancelForm.fyp': 'Cancelled FYP · the issued FYP',
  'cancelForm.fypRead': '{amount} · not entered separately',
  'cancelForm.help':
    'To undo the cancellation or change its date later: the Edit button on this policy’s row.',
  'cancelForm.close': 'Close',
  'cancelForm.done': 'Policy cancelled',
  'cancelForm.doneUndo': 'undo with the Edit button',
  'trash.blocked.cancelled': 'Cancellation date {date} is after today.',
  'trash.restore.cancelled': '{status} · issued {date} · {fyp}',
  // A backup of another currency (G-04), the mockup's dialog.
  'settings.backup.otherCurrency': 'The file uses {file}; the open data uses {expected}',
  'settings.backup.otherCurrencyHelp':
    'A database has one currency and the app does not convert. To use this file: Start over, choose {file} at the Currency step, then choose this file at the Data step. Your current data has not changed.',
  'money.error.too-large': 'This amount is too large.',
  'money.error.ambiguous': '"{text}" can be read two ways.',
  'money.mark': 'Use "," for thousands and "." for decimals.',
  'money.unit': 'The English interface uses K, Mil and Bil.',
  'money.didYouMean': 'Did you mean:',
  'money.pickOne': 'Pick one:',
  'money.fill': 'Fill in {text} = {amount}',
  'sep.equals': '=',
  // The words of each platform (Mac-5a): {mod} is ⌘ or Ctrl+, {store} the key store; the data
  // folder depends on the platform and the mode (ADR-0019 §2).
  'aiPanel.web.copyFailed':
    'Could not copy — select all of the text below ({mod}A in the box), then {mod}C. ChatGPT is open.',
  'aiPanel.web.bothFailed':
    'Could not copy or open the browser — select all of the text below ({mod}A in the box), {mod}C, then open chatgpt.com yourself.',
  'aiPanel.web.pastePlaceholder': 'Paste the answer from ChatGPT ({mod}V)',
  'aiError.AI_KEYRING': "Could not read or write the API key in this computer's key store.",
  'settingsAi.providerWeb': 'OpenCode is only in the desktop app.',
  'settingsAi.keyWeb': 'Only in the desktop app.',
  'settingsAi.keyHelp':
    'The API key is kept in {store} on this computer — never in the data file or a backup, and never shown again. Each computer enters its own key.',
  'settingsAi.keyNotSaved':
    'The API key was not saved. Try again; if it still fails, check {store}.',
  'settingsAi.keyStore.windows': 'Windows Credential Manager',
  'settingsAi.keyStore.mac': 'the macOS Keychain',
  'reports.exportFailedHelp':
    'Could not write to the exports folder of the data folder (the disk is full, or the app may not write there). The data in the app is not affected.',
  'storage.dataFolderModes':
    'Windows: %LOCALAPPDATA%\\com.heritas.lcrm, or Project2C-data next to the exe in portable mode; macOS: ~/Library/Application Support/com.heritas.lcrm',
  'storage.openFailedHelp':
    "The app has written nothing to the file. The automatic backups are in the backups folder of the data folder ({folder}): copy the newest one over project2c.db in the data folder to restore it, then close this window and open the app again. If the backups folder cannot be opened, first ask the computer's administrator for the right to read it again. The newest backup may be the faulty file itself: then copy the one before it, then older ones.",
  'storage.backupFailedHelp':
    'The data file has not changed; there is nothing to restore. The app copies it to the backups folder of the data folder ({folder}) before opening it: check that the disk has free space, that the folder is not read-only or held by another program, and that the user account in use may read and write it, then close this window and open the app again.',
  'storage.diskFullHelp':
    'The data file has not changed; there is nothing to restore. The app copies it to the backups folder of the data folder before opening it, but the disk that holds the data folder ({folder}) is full. Delete some files on that disk (for example old files in the exports folder of the data folder), then close this window and open the app again.',
  'storage.fileInUseHelp':
    "The data file is not damaged; there is nothing to restore. Another program (a backup, sync or antivirus tool, or one that opens SQLite files) has a file of the app's data folder ({folder}) open: close that program, then close this window and open the app again.",
  'storage.accessDeniedHelp':
    "The data file is not damaged; there is nothing to restore. Check that the data folder ({folder}) and its files are not read-only or locked (macOS: Locked in Finder's Get Info), and that the user account in use may write and delete files in it (a portable exe run from a read-only drive, or from a folder that needs administrator rights such as Program Files: copy the exe's whole folder elsewhere), then close this window and open the app again.",
  'storage.dataDirUnreachable': 'Cannot reach the data folder Project2C-data',
  'storage.dataDirUnreachableHelp':
    'The data file is not damaged; there is nothing to restore. The Project2C-data folder next to the exe is a link (junction) to a folder that is no longer there: the drive that holds it (a USB stick, a network drive) was removed or disconnected, or that folder was deleted or renamed. Plug in or reconnect that drive, or fix the link so it points to the data folder, then close this window and open the app again.',
  'settings.backup.exportHelp':
    'Writes all the data (soft-deleted records included) to the exports folder of the data folder.',
  'settings.backup.exportFailed':
    'The backup was not exported. Check the disk and the right to write to the exports folder of the data folder, then try again.',
  'settings.backup.exportTooLarge':
    'The backup was not exported: the data is over {limitMb} MB, so the file could not be imported again. Use a .db copy in the backups folder of the data folder instead: copy it over project2c.db while the app is closed.',
  'settings.backup.confirmBackup':
    'The current data is backed up first to the backups folder of the data folder. Importing does not merge data.',
  'settings.demo.confirmBackup':
    'The app first backs up the data file to the backups folder of the data folder (its path is in Settings → Data); to restore, copy that backup over project2c.db in the data folder while the app is closed.',
  'settings.demo.doneBackup': 'Backup: {file} (backups folder)',
  'toast.movedToTrash.appointment': 'Appointment moved to Trash',
  'toast.movedToTrash.customer': 'Customer moved to Trash',
  'toast.movedToTrash.policy': 'Policy moved to Trash',
  'toast.movedToTrash.team': 'Team moved to Trash',
  'toast.movedToTrash.person': 'Staff member moved to Trash',
  'toast.undo': 'Undo',
  'toast.undoGone': 'The record is no longer in Trash, so this cannot be undone.',
  'toast.close': 'Close notification',
  'toast.appointmentCreated': 'Appointment created',
  'trash.purge.backup':
    'The app first backs up the data file to the backups folder of the data folder (its path is in Settings → Data). To get the data back as it was before emptying: copy that backup over project2c.db in the data folder while the app is closed (the changes made since are lost).',
  'storage.saveDiskFull':
    'The data was not saved to the file: the disk that holds the data folder is full. Delete some files on that disk (for example old files in the exports folder of the data folder; its path is in Settings → Data). The data is still in the app and will be saved with the next change.',
  'storage.saveReadOnly':
    "The data was not saved to the file: the data file (Settings → Data) is read-only or locked, or the user account in use may not write or delete it. Turn read-only off (Windows: right-click the file → Properties → clear Read-only; macOS: select the file in Finder → Get Info → clear Locked, give Read & Write) or ask the computer's administrator to give the rights back. The data is still in the app and will be saved with the next change.",
  'storage.saveFolderReadOnly':
    "The data was not saved to the file: the data folder (its path is in Settings → Data) does not let the user account in use create new files in it. Ask the computer's administrator to give back the right to write to it. The data is still in the app and will be saved with the next change.",
  'close.unsavedBodyDiskFull':
    'The latest changes were not written to the file because the disk that holds the data folder is full. Delete some files on that disk (for example old files in the exports folder of the data folder; its path is in Settings → Data), then choose Try again, or close the app and drop the unsaved changes.',
  'close.unsavedBodyReadOnly':
    "The latest changes were not written to the file because the data file (Settings → Data) is read-only or locked, or the user account in use may not write or delete it. Turn read-only off (Windows: right-click the file → Properties → clear Read-only; macOS: select the file in Finder → Get Info → clear Locked, give Read & Write) or ask the computer's administrator to give the rights back, then choose Try again. Or close the app and drop the unsaved changes.",
  'close.unsavedBodyFolderReadOnly':
    "The latest changes were not written to the file because the data folder (its path is in Settings → Data) does not let the user account in use create new files in it. Ask the computer's administrator to give back the right to write to it, then choose Try again. Or close the app and drop the unsaved changes.",
  // The next step of an empty place, and the filter it names (VA3c, mockup components.html 09).
  'filter.clear': 'Clear filter',
  'appointments.dayEmptyNext': 'Pick a day with dots on the calendar to see its appointments.',
  'appointments.dayNoMatch': 'No appointments match on this day.',
  'appointments.dayNoMatchNext':
    'Filtering by Coordinator: {name}. Clear it in the Coordinator box, or pick another day.',
  'appointments.listEmpty': 'No appointments yet in {period}',
  'appointments.listEmptyNext': 'Create an appointment, or view another period.',
  'appointments.listNoMatch': 'No appointments match in {period}',
  'appointments.listNoMatchNext':
    'Filtering by Coordinator: {name}. Clear the filter or view another period.',
  'appointments.toThisMonth': 'Back to this month',
  'customers.empty': 'No customers yet in this view',
  'customers.emptyNext': 'Press "+ Customer" to add one.',
  'customers.search.label': 'Find customer',
  'customers.search.placeholder': 'Find a customer by name or ID, accents optional',
  'customers.search.list': 'Matching customers',
  'customers.search.found': { one: '{count} match', other: '{count} matches' },
  'customers.search.inView': 'In the view {scope}',
  'customers.search.outOfView': 'Outside the view · opens the profile, the Kanban stays',
  'customers.search.sub': '– RM {rm} – {team}',
  'customers.search.none': 'No customer matches "{text}"',
  'customers.search.noneNext':
    'Find by name, accents optional, or by customer ID such as K-4H2N. The search covers every customer, closed ones too.',
  'customers.search.clear': 'Clear search',
  'customer.notFoundNext':
    'Go back to Customers to pick another customer. A deleted customer is in Settings → Trash and can be restored.',
  'customer.noAppointmentsNext': 'Press "+ Appointment" at the top of the profile to create one.',
  'policies.emptyNext':
    'When the customer pays the premium, record the policy as submitted (FYP, submission date) → then issued (issue date).',
  'timeline.emptyNext': 'Filtering by: {label}. Clear the filter to see the whole timeline.',
  'trash.noMatchNext': 'Filtering by: {parts}. Remove a condition to see other records.',
  'trash.filter.kind': 'Kind {label}',
  'trash.filter.query': 'Name contains "{name}"',
  'team.noneNext': 'Press "+ Team" to create one.',
  'team.emptyNext': 'Press "+ Staff" to add an RM to this team.',
  // Tạo / Sửa team, the top of a team (C3, mockup search-rm-team.html #team).
  'team.edit': 'Edit team',
  'team.preview': 'Preview',
  'team.newSub': 'A name is all it needs; colour and icon are optional',
  'team.editSub': { one: '{team} · {rm} RM · {name}', other: '{team} · {rm} RMs · {name}' },
  'team.colorLabel': 'Colour of the team name',
  'team.iconLabel': 'Icon',
  'team.optional': 'optional',
  'team.lookDefault': 'Default',
  // The fields of the Forecast in the dialogs (D3).
  'team.target':
    'Monthly target (KPI) {month} (Total FYP target of the team · leave empty = not set)',
  'team.targetHelp':
    'One target for each month; a new month opens with the target of the month before as a suggestion. The target of all teams is the sum of the team targets, not entered on its own. An RM has no target.',
  'team.targetRead': '{read} · {month}: {amount}',
  'team.targetSuggested':
    '{read} · opened with the target of {month} as a suggestion; you can change it, and saving sets it for this month',
  'team.targetEmpty': 'Left empty: no monthly target (KPI) for {month}.',
  'team.targetPositive': 'The monthly target (KPI) must be above 0 (or left empty).',
  'appointmentForm.caseSizeFilled':
    "{read} · filled in with the customer's latest number (entered {date}); you can change it",
  'appointmentForm.caseSizeHelp':
    'This number goes into the Forecast on the day of the appointment. Left empty, the appointment is listed under "Appointments without a case size".',
  'reschedule.caseSize': 'Expected case size (of the new appointment)',
  'reschedule.caseSizeKept':
    '{read} · opened with the number of the appointment being rescheduled; left as it is, the new appointment keeps the number and the day it was entered ({date})',
  'team.lookHelp':
    'With no colour or icon, the team keeps the default look (the name in the colour of the text, the shared team icon).',
  'team.color.accent': 'Champagne',
  'team.color.info': 'Blue',
  'team.color.n2': 'Purple',
  'team.color.submitted': 'Teal',
  'team.color.ok': 'Green',
  'team.color.warn': 'Orange',
  'team.icon.star': 'Star',
  'team.icon.sunrise': 'Sunrise',
  'team.icon.sun': 'Sun',
  'team.icon.mountain': 'Mountain',
  'team.icon.leaf': 'Leaf',
  'team.icon.flame': 'Flame',
  'team.icon.shield': 'Shield',
  'team.icon.anchor': 'Anchor',
  'team.brief.net': 'Policies',
  'team.brief.when': 'month {month}, up to {date}',
  'error.TEAM_STYLE_INVALID': 'The colour or icon of the team is not in the list.',
  'nav.back': '← {name}',
  'rmPage.role': 'RM',
  'rmPage.lead': 'TL {name}',
  'rmPage.openCount': { one: '{count} open customer', other: '{count} open customers' },
  'rmPage.closedCount': '{count} closed',
  'rmPage.listTitle': 'Assigned customers',
  'rmPage.listNote': 'the assigned RM on the customer profile',
  'rmPage.status': 'Open or closed customers',
  'rmPage.open': 'Open',
  'rmPage.closed': 'Closed',
  'rmPage.colCustomer': 'Customer',
  'rmPage.colLastMet': 'Last met',
  'rmPage.colNext': 'Upcoming appointment',
  'rmPage.colPolicies': 'Policies',
  'rmPage.neverMet': 'Not met yet',
  'rmPage.noNext': 'None booked',
  'rmPage.today': 'today',
  'rmPage.daysAgo': { one: '{count} day ago', other: '{count} days ago' },
  'rmPage.daysAhead': { one: '{weekday} · in {count} day', other: '{weekday} · in {count} days' },
  'rmPage.none': 'RM {name} has no assigned customer yet',
  'rmPage.noneNext': 'A customer shows here once its profile names this RM as the assigned RM.',
  'rmPage.noOpen': 'This RM has no open customer.',
  'rmPage.noClosed': 'This RM has no closed customer.',
  'rmPage.foot': 'Click a customer to open the profile · sorted by default: longest unmet first',
  'rmPage.colCadence': 'Meeting cadence · 8 weeks',
  'rmPage.cadence.legend': 'Key to the meeting cadence',
  'rmPage.cadence.met': 'met',
  'rmPage.cadence.unrecorded': 'past, outcome not recorded',
  'rmPage.cadence.planned': 'scheduled, not due yet',
  'rmPage.cadence.missed': 'booked but not held',
  'rmPage.cadence.none': 'no appointment',
  'rmPage.cadence.week': 'Week {range}: {mark}',
  'rmPage.cadence.read': 'Meeting cadence over 8 weeks, {range}: {parts}',
  'rmPage.cadence.count.met': { one: '{count} week met', other: '{count} weeks met' },
  'rmPage.cadence.count.missed': {
    one: '{count} week not held',
    other: '{count} weeks not held',
  },
  'rmPage.cadence.count.unrecorded': {
    one: '{count} week with the outcome not recorded',
    other: '{count} weeks with the outcome not recorded',
  },
  'rmPage.cadence.count.planned': {
    one: '{count} week scheduled',
    other: '{count} weeks scheduled',
  },
  'rmPage.cadence.failed': 'The 8-week meeting cadence could not be worked out',
  'rmPage.cadence.failedNext':
    'The four numbers at the top of the page are still right. Try again, or open each customer to see its appointments.',
  'rmPage.cadence.retry': 'Try again',
  'rmPage.error.title': 'This RM page ran into an error and cannot be shown',
  'rmPage.error.help':
    'The saved data is not affected. Go back or choose another screen in the sidebar; if the error comes back, send the technical details below to whoever supports you.',
  'forecast.today': 'Today {date}',
  'forecast.day': '{weekday} {date}',
  'forecast.switch': 'Forecast period',
  'forecast.thisWeek': 'This week',
  'forecast.nextWeek': 'Next week',
  'forecast.thisMonth': 'This month',
  'forecast.note.week': 'days already past and Sundays are not counted',
  'forecast.note.month': 'Monday → Saturday only, Sundays are not counted',
  'forecast.lead.week': 'Forecast · This week',
  'forecast.lead.nextWeek': 'Forecast · Next week',
  'forecast.lead.month': 'Forecast · Month {month}, from today',
  'forecast.lead.chip.week': 'today → Saturday',
  'forecast.lead.chip.nextWeek': 'Monday → Saturday',
  'forecast.lead.chip.month': 'to the end of the month, Sundays not counted',
  'forecast.lead.carrying': {
    one: '{count} appointment with a case size',
    other: '{count} appointments with a case size',
  },
  'forecast.lead.other': {
    one: '{count} other appointment of a customer already counted',
    other: '{count} other appointments of customers already counted',
  },
  'forecast.lead.stages': 'The forecast by stage',
  'forecast.lead.law':
    'The expected case size of each appointment, added up as entered, with no weighting; each customer counts once.',
  'forecast.lead.missing': {
    one: '{count} appointment missing case size',
    other: '{count} appointments missing case size',
  },
  'forecast.lead.complete': 'Every appointment in the range has a case size',
  'forecast.lead.none': 'No appointment in the range yet',
  'forecast.runway': 'Runway of month {month}',
  'forecast.runway.meta': 'achieved + forecast',
  'forecast.landing': 'progress to target',
  'forecast.ofKpi': '{value}% of KPI',
  'forecast.gap.over': 'over by {amount}',
  'forecast.gap.short': 'remaining {amount}',
  'forecast.achieved': 'Achieved',
  'forecast.achieved.sub': 'Total FYP {range}',
  'forecast.ahead': '+ Forecast to month end',
  'forecast.ahead.count': { one: '{count} appointment', other: '{count} appointments' },
  'forecast.kpi': 'Monthly target (KPI)',
  'forecast.kpi.teams': { one: 'sum of {teams} team', other: 'sum of {teams} teams' },
  'forecast.kpi.achieved': 'achieved {value}%',
  'forecast.kpi.rm': 'No KPI of its own',
  'forecast.kpi.byTeam': 'The KPI is set by team',
  'forecast.kpi.unset': 'No KPI set',
  'forecast.kpi.incomplete': 'KPI incomplete',
  'forecast.kpi.missing': '{name}: no KPI set for month {month}',
  'forecast.kpi.mark': 'KPI {amount}',
  'forecast.bar': 'Runway: achieved {amount}, forecast {expected}',
  'forecast.bar.kpi': 'Runway: achieved {amount}, forecast {expected}, KPI {max}',
  'forecast.key.thisWeek': 'This week {stage}',
  'forecast.key.rest': 'The weeks after',
  'forecast.pace': 'Needed per week',
  'forecast.pace.formula': '= ({max} − {amount}) ÷ weeks left: {number}',
  'forecast.pace.week': 'forecast this week',
  'forecast.pace.nextWeek': 'forecast next week',
  'forecast.pace.enough': 'on pace',
  'forecast.pace.under': 'under by {amount}',
  'forecast.pace.reached': 'Monthly target (KPI) achieved · nothing more needed per week',
  'forecast.pace.shortMonth': {
    one: '{count} day left in the month (Monday → Saturday), less than a week: no amount needed per week',
    other:
      '{count} days left in the month (Monday → Saturday), less than a week: no amount needed per week',
  },
  'forecast.pace.noTarget':
    'With no KPI there is no progress to target in %, no remaining amount and no amount needed per week.',
  'forecast.empty': 'No appointment from today to {date}',
  'forecast.empty.next':
    'Forecast adds up the expected case size of the Scheduled appointments of customers now in N3, N2 or N1. Book an appointment and enter its expected case size to see a number here.',
  'forecast.days.week': 'This week by day',
  'forecast.days.nextWeek': 'Next week by day',
  'forecast.days.week.meta':
    'Monday → Saturday · click a day to see all of it, a card to open the customer profile',
  'forecast.days.month': 'Month {month} by week',
  'forecast.days.month.meta':
    'Monday → Saturday, no Sunday · the deeper a cell, the more that day brings · click a cell to see its appointments',
  'forecast.days.total': 'Whole week',
  'forecast.day.past': 'past',
  'forecast.day.after': 'month {month}',
  'forecast.day.noNumber': 'no number yet',
  'forecast.day.none': '—',
  'forecast.day.open': {
    one: 'See the {count} appointment of {date}',
    other: 'See the {count} appointments of {date}',
  },
  'forecast.row.week': 'this week',
  'forecast.row.nextWeek': 'next week',
  'forecast.row.after': 'into month {month}',
  'forecast.card.missing': 'no case size',
  'forecast.card.other': 'counted at {date}',
  'forecast.list.expected': '{amount} forecast',
  'forecast.list.other': 'counted at {date}: {amount}',
  'forecast.list.note':
    'Click a row to open the customer profile. Only the Scheduled appointments of customers now in N3 / N2 / N1.',
  'forecast.error.title': 'The data of the Forecast could not be read',
  'forecast.error.help':
    'The saved data is not affected. Click Try again; if the error comes back, send the technical detail below to whoever supports you.',
  'team.searchRm.label': 'Find RM',
  'team.searchRm.placeholder': 'Find an RM by name, accents optional',
  'team.searchRm.list': 'Matching RMs',
  'team.searchRm.sub': '– {team}',
  'team.searchRm.kind': 'RM page',
  'team.searchRm.none': 'No RM matches "{text}"',
  'team.searchRm.noneNext': 'Type the name of an RM, accents optional.',
  'error.PERSON_NAME_TAKEN':
    'Team {team} already has {name}. Add a word to the full name to tell the two apart.',
  'outcome.invalidText':
    'The field "{field}" has a character that cannot be saved (a NUL, or one broken in pasting): delete it, then save again.',
};
