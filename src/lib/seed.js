// SYNTHETIC seed data — invented issues for demo/tests/preview only.
// Never presented as real Jira data; every surface labels it as synthetic.
const DAY = 24 * 60 * 60 * 1000;
const iso = (now, offsetDays) => new Date(now + offsetDays * DAY).toISOString();

export function makeSeedQueue(now = Date.now()) {
  return [
    { key: 'DEMO-101', summary: 'Checkout payment fails with 500 on card retry', priority: 'Highest', status: 'To Do', assignee: null, component: 'payments', labels: ['incident', 'customer'], created: iso(now, -6), updated: iso(now, -4), dueDate: iso(now, 0.5), commentsCount: 8, linksCount: 3 },
    { key: 'DEMO-102', summary: 'Checkout payment fails on card retry for customers', priority: 'High', status: 'To Do', assignee: 'Asha (synthetic)', component: 'payments', labels: ['customer'], created: iso(now, -5), updated: iso(now, -1), dueDate: iso(now, 2), commentsCount: 2, linksCount: 1 },
    { key: 'DEMO-103', summary: 'Login page slow on mobile Safari', priority: 'Medium', status: 'In Progress', assignee: 'Ravi (synthetic)', component: 'auth', labels: [], created: iso(now, -12), updated: iso(now, -9), dueDate: iso(now, -1), commentsCount: 1, linksCount: 0 },
    { key: 'DEMO-104', summary: 'Add CSV export to reports dashboard', priority: 'Low', status: 'To Do', assignee: null, component: 'reports', labels: [], created: iso(now, -20), updated: iso(now, -15), dueDate: null, commentsCount: 0, linksCount: 0 },
    { key: 'DEMO-105', summary: 'Session token not rotated after password change', priority: 'High', status: 'To Do', assignee: 'Ravi (synthetic)', component: 'auth', labels: ['security'], created: iso(now, -3), updated: iso(now, -3), dueDate: iso(now, 1), commentsCount: 6, linksCount: 2 },
    { key: 'DEMO-106', summary: 'Invoice PDF totals mismatch tax rounding', priority: 'Medium', status: 'In Progress', assignee: 'Asha (synthetic)', component: 'payments', labels: ['customer'], created: iso(now, -8), updated: iso(now, -2), dueDate: iso(now, 5), commentsCount: 3, linksCount: 0 },
    { key: 'DEMO-107', summary: 'Typo in empty-state copy on settings page', priority: 'Lowest', status: 'To Do', assignee: 'Meera (synthetic)', component: 'ui', labels: [], created: iso(now, -2), updated: iso(now, -2), dueDate: null, commentsCount: 0, linksCount: 0 },
    { key: 'DEMO-108', summary: 'API rate limit blocks partner integration sync', priority: 'Highest', status: 'To Do', assignee: null, component: 'api', labels: ['blocker', 'customer'], created: iso(now, -4), updated: iso(now, -4), dueDate: iso(now, -0.5), commentsCount: 11, linksCount: 4 },
  ];
}
