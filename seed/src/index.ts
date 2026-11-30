import { randomUUID, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';

faker.seed(1234);

const prisma = new PrismaClient();
const mongoUrl =
  process.env.MONGO_URL ||
  'mongodb://ledgerly:mongo_dev_pw@mongodb:27017/ledgerly?authSource=admin';

const DEFAULT_PASSWORD = 'Password123!';
const BOOTSTRAP_PASSWORD = 'admin123';

const ROLES = ['owner', 'admin', 'accountant', 'employee'] as const;
type RoleName = (typeof ROLES)[number];

const EXPENSE_CATEGORIES = [
  'Travel',
  'Meals',
  'Software',
  'Office Supplies',
  'Hardware',
  'Marketing',
  'Training',
  'Utilities',
];

const money = (n: number): string => n.toFixed(2);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;

async function createManyBatched(
  model: { createMany: (args: { data: unknown[]; skipDuplicates?: boolean }) => Promise<unknown> },
  data: unknown[],
  size = 500
): Promise<void> {
  for (let i = 0; i < data.length; i += size) {
    await model.createMany({ data: data.slice(i, i + size), skipDuplicates: true });
  }
}

async function main(): Promise<void> {
  const existing = await prisma.organization.count();
  if (existing > 0) {
    console.log(`seed: ${existing} organizations already present — skipping (run 'make reset' to reseed).`);
    return;
  }

  console.log('seed: hashing passwords...');
  const defaultHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const bootstrapHash = await bcrypt.hash(BOOTSTRAP_PASSWORD, 10);

  // ---- Platform (staff) organization ----
  const platformOrg = await prisma.organization.create({
    data: { name: 'Ledgerly', slug: 'ledgerly', plan: 'internal' },
  });

  await prisma.user.createMany({
    data: [
      {
        orgId: platformOrg.id,
        email: 'admin@ledgerly.local',
        passwordHash: bootstrapHash,
        name: 'Platform Admin',
        role: 'owner',
        isPlatformStaff: true,
      },
      {
        orgId: platformOrg.id,
        email: 'ops@ledgerly.local',
        passwordHash: defaultHash,
        name: 'Platform Ops',
        role: 'admin',
        isPlatformStaff: true,
      },
    ],
  });

  // ---- Tenant organizations ----
  const sampleSlugs = ['acme', 'globex'];
  const orgDefs: { name: string; slug: string }[] = [
    { name: 'Acme Inc', slug: 'acme' },
    { name: 'Globex Corporation', slug: 'globex' },
  ];
  const usedSlugs = new Set(sampleSlugs);
  while (orgDefs.length < 10) {
    const name = faker.company.name();
    let slug = faker.helpers.slugify(name).toLowerCase().slice(0, 24);
    if (!slug || usedSlugs.has(slug)) slug = `${slug}-${orgDefs.length}`;
    usedSlugs.add(slug);
    orgDefs.push({ name, slug });
  }

  const tenantOrgs: { id: string; slug: string; name: string }[] = [];
  for (const def of orgDefs) {
    const org = await prisma.organization.create({
      data: {
        name: def.name,
        slug: def.slug,
        plan: pick(['free', 'starter', 'business', 'enterprise']),
        creditBalance: money(randInt(0, 500)),
      },
    });
    tenantOrgs.push({ id: org.id, slug: def.slug, name: def.name });
  }

  // ---- Users per tenant org ----
  type SeedUser = { id: string; orgId: string; role: RoleName };
  const allUsers: SeedUser[] = [];
  const usersData: Record<string, unknown>[] = [];
  const emailSet = new Set<string>();

  for (const org of tenantOrgs) {
    const isSample = sampleSlugs.includes(org.slug);

    // Deterministic one-account-per-role for every org (documented test accounts).
    for (const role of ROLES) {
      const id = randomUUID();
      const email = `${role}@${org.slug}.example`;
      emailSet.add(email);
      usersData.push({
        id,
        orgId: org.id,
        email,
        passwordHash: defaultHash,
        name: `${role[0].toUpperCase()}${role.slice(1)} ${org.name}`.slice(0, 60),
        role,
      });
      allUsers.push({ id, orgId: org.id, role });
    }

    // A dedicated account with two-factor enabled (TOTP secret JBSWY3DPEHPK3PXP).
    if (org.slug === 'acme') {
      const id = randomUUID();
      const email = 'twofa@acme.example';
      emailSet.add(email);
      usersData.push({
        id,
        orgId: org.id,
        email,
        passwordHash: defaultHash,
        name: 'Taylor Finch',
        role: 'accountant',
        totpEnabled: true,
        totpSecret: 'JBSWY3DPEHPK3PXP',
      });
      allUsers.push({ id, orgId: org.id, role: 'accountant' });
    }

    // Filler users (weighted toward employees).
    const fillerCount = isSample ? randInt(16, 22) : randInt(12, 18);
    for (let i = 0; i < fillerCount; i++) {
      const role: RoleName = faker.helpers.weightedArrayElement([
        { weight: 1, value: 'admin' },
        { weight: 2, value: 'accountant' },
        { weight: 7, value: 'employee' },
      ]);
      const first = faker.person.firstName();
      const last = faker.person.lastName();
      let email = `${first}.${last}.${i}@${org.slug}.example`.toLowerCase();
      if (emailSet.has(email)) email = `${randomUUID().slice(0, 6)}@${org.slug}.example`;
      emailSet.add(email);
      const id = randomUUID();
      usersData.push({
        id,
        orgId: org.id,
        email,
        passwordHash: defaultHash,
        name: `${first} ${last}`,
        role,
        bioMarkdown: faker.datatype.boolean() ? `**${faker.person.jobTitle()}** at ${org.name}.` : null,
      });
      allUsers.push({ id, orgId: org.id, role });
    }
  }
  await createManyBatched(prisma.user, usersData);
  console.log(`seed: created ${usersData.length + 2} users across ${tenantOrgs.length} tenant orgs`);

  // ---- Customers ----
  const customersByOrg = new Map<string, string[]>();
  const customersData: Record<string, unknown>[] = [];
  for (const org of tenantOrgs) {
    const ids: string[] = [];
    const count = randInt(8, 15);
    for (let i = 0; i < count; i++) {
      const id = randomUUID();
      ids.push(id);
      customersData.push({
        id,
        orgId: org.id,
        name: faker.company.name(),
        email: faker.internet.email().toLowerCase(),
        phone: faker.phone.number(),
        address: faker.location.streetAddress(),
        city: faker.location.city(),
        country: faker.location.country(),
      });
    }
    customersByOrg.set(org.id, ids);
  }
  await createManyBatched(prisma.customer, customersData);
  console.log(`seed: created ${customersData.length} customers`);

  // ---- Invoices + line items + payments + comments ----
  const invoicesData: Record<string, unknown>[] = [];
  const lineItemsData: Record<string, unknown>[] = [];
  const paymentsData: Record<string, unknown>[] = [];
  const commentsData: Record<string, unknown>[] = [];

  const INVOICES_PER_ORG = 200;
  for (const org of tenantOrgs) {
    const orgUsers = allUsers.filter((u) => u.orgId === org.id);
    const orgCustomers = customersByOrg.get(org.id) ?? [];
    for (let seq = 1; seq <= INVOICES_PER_ORG; seq++) {
      const invoiceId = randomUUID();
      const issueDate = faker.date.past({ years: 1 });
      const dueDate = new Date(issueDate.getTime() + randInt(7, 45) * 86400000);
      const status = faker.helpers.weightedArrayElement([
        { weight: 2, value: 'draft' },
        { weight: 4, value: 'sent' },
        { weight: 5, value: 'paid' },
        { weight: 2, value: 'overdue' },
        { weight: 1, value: 'void' },
      ]);

      const nLines = randInt(1, 5);
      let subtotal = 0;
      for (let li = 0; li < nLines; li++) {
        const quantity = randInt(1, 10);
        const unitPrice = randInt(20, 600) + 0.0;
        const amount = quantity * unitPrice;
        subtotal += amount;
        lineItemsData.push({
          id: randomUUID(),
          invoiceId,
          description: faker.commerce.productName(),
          quantity,
          unitPrice: money(unitPrice),
          amount: money(amount),
        });
      }
      const tax = Math.round(subtotal * 0.1 * 100) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const createdBy = pick(orgUsers);

      invoicesData.push({
        id: invoiceId,
        orgId: org.id,
        customerId: pick(orgCustomers),
        number: `INV-${String(seq).padStart(5, '0')}`,
        status,
        currency: 'USD',
        issueDate,
        dueDate,
        subtotal: money(subtotal),
        tax: money(tax),
        total: money(total),
        notes: faker.datatype.boolean() ? faker.lorem.sentence() : null,
        shareToken: randomBytes(24).toString('base64url'),
        createdById: createdBy?.id ?? null,
        createdAt: issueDate,
      });

      if (status === 'paid') {
        paymentsData.push({
          id: randomUUID(),
          orgId: org.id,
          invoiceId,
          amount: money(total),
          method: pick(['card', 'bank_transfer', 'credit', 'cash']),
          reference: faker.finance.transactionDescription().slice(0, 40),
          createdAt: new Date(dueDate.getTime() - randInt(0, 10) * 86400000),
        });
      }

      // A few invoices get comment threads.
      if (Math.random() < 0.15) {
        const nComments = randInt(1, 3);
        for (let c = 0; c < nComments; c++) {
          commentsData.push({
            id: randomUUID(),
            invoiceId,
            userId: pick(orgUsers).id,
            bodyMarkdown: faker.lorem.sentence(),
            createdAt: faker.date.between({ from: issueDate, to: new Date() }),
          });
        }
      }
    }
  }
  await createManyBatched(prisma.invoice, invoicesData);
  await createManyBatched(prisma.invoiceLineItem, lineItemsData, 1000);
  await createManyBatched(prisma.payment, paymentsData);
  await createManyBatched(prisma.invoiceComment, commentsData);
  console.log(
    `seed: created ${invoicesData.length} invoices, ${lineItemsData.length} line items, ${paymentsData.length} payments, ${commentsData.length} comments`
  );

  // ---- Expenses ----
  const expensesData: Record<string, unknown>[] = [];
  const EXPENSES_PER_ORG = 100;
  for (const org of tenantOrgs) {
    const orgUsers = allUsers.filter((u) => u.orgId === org.id);
    const approvers = orgUsers.filter((u) => u.role !== 'employee');
    for (let i = 0; i < EXPENSES_PER_ORG; i++) {
      const createdAt = faker.date.past({ years: 1 });
      const status = faker.helpers.weightedArrayElement([
        { weight: 3, value: 'pending' },
        { weight: 5, value: 'approved' },
        { weight: 2, value: 'rejected' },
      ]);
      const approver = status === 'approved' && approvers.length ? pick(approvers) : null;
      expensesData.push({
        id: randomUUID(),
        orgId: org.id,
        submittedById: pick(orgUsers).id,
        amount: money(randInt(10, 2000) + Math.random()),
        currency: 'USD',
        category: pick(EXPENSE_CATEGORIES),
        description: faker.commerce.productDescription().slice(0, 120),
        status,
        approvedById: approver?.id ?? null,
        approvedAt: approver ? new Date(createdAt.getTime() + randInt(1, 14) * 86400000) : null,
        createdAt,
      });
    }
  }
  await createManyBatched(prisma.expense, expensesData);
  console.log(`seed: created ${expensesData.length} expenses`);

  // ---- Coupons, credit transactions, email templates, webhooks, api keys ----
  const couponsData: Record<string, unknown>[] = [];
  const creditData: Record<string, unknown>[] = [];
  const templateData: Record<string, unknown>[] = [];
  const webhookData: Record<string, unknown>[] = [];
  const apiKeyData: Record<string, unknown>[] = [];

  for (const org of tenantOrgs) {
    for (let i = 0; i < 3; i++) {
      couponsData.push({
        id: randomUUID(),
        orgId: org.id,
        code: `${org.slug.toUpperCase().slice(0, 6)}-${faker.string.alphanumeric(5).toUpperCase()}`,
        discountType: pick(['percent', 'amount']),
        discountValue: money(randInt(5, 40)),
        maxRedemptions: pick([null, 10, 50, 100]),
        timesRedeemed: randInt(0, 5),
        expiresAt: faker.date.future({ years: 1 }),
      });
      creditData.push({
        id: randomUUID(),
        orgId: org.id,
        amount: money(randInt(-200, 500)),
        reason: pick(['Promotional credit', 'Refund', 'Manual adjustment', 'Referral bonus']),
      });
    }
    for (const key of ['invoice_sent', 'payment_received', 'invitation'] as const) {
      templateData.push({
        id: randomUUID(),
        orgId: org.id,
        key,
        subject:
          key === 'invoice_sent'
            ? 'Invoice {{invoice.number}} from {{org.name}}'
            : key === 'payment_received'
              ? 'Payment received for {{invoice.number}}'
              : 'You have been invited to {{org.name}}',
        body:
          key === 'invoice_sent'
            ? 'Hi {{customer.name}}, your invoice {{invoice.number}} for {{invoice.total}} is ready.'
            : key === 'payment_received'
              ? 'Thanks {{customer.name}}, we received your payment for {{invoice.number}}.'
              : 'Hello, {{inviter.name}} has invited you to join {{org.name}} on Ledgerly.',
      });
    }
    if (Math.random() < 0.5) {
      webhookData.push({
        id: randomUUID(),
        orgId: org.id,
        url: `https://hooks.${org.slug}.example/ledgerly`,
        secret: randomBytes(16).toString('hex'),
        events: pick(['*', 'invoice.paid', 'expense.approved']),
      });
    }
    const keyCount = randInt(1, 2);
    for (let i = 0; i < keyCount; i++) {
      const raw = `lgk_${randomBytes(18).toString('hex')}`;
      apiKeyData.push({
        id: randomUUID(),
        orgId: org.id,
        name: pick(['Default', 'CI', 'Integration', 'Reporting']),
        prefix: raw.slice(0, 12),
        keyHash: await bcrypt.hash(raw, 10),
        scopes: pick(['read', 'read,write']),
      });
    }
  }
  await createManyBatched(prisma.coupon, couponsData);
  await createManyBatched(prisma.creditTransaction, creditData);
  await createManyBatched(prisma.emailTemplate, templateData);
  await createManyBatched(prisma.webhook, webhookData);
  await createManyBatched(prisma.apiKey, apiKeyData);
  console.log(
    `seed: created ${couponsData.length} coupons, ${templateData.length} templates, ${apiKeyData.length} api keys, ${webhookData.length} webhooks`
  );

  // ---- Help articles (public) ----
  const helpArticles = [
    ['getting-started', 'Getting started with Ledgerly', 'billing'],
    ['create-first-invoice', 'Create your first invoice', 'invoices'],
    ['send-invoice-email', 'Send an invoice by email', 'invoices'],
    ['public-share-links', 'Share an invoice with a public link', 'invoices'],
    ['expense-approvals', 'How expense approvals work', 'expenses'],
    ['upload-receipts', 'Uploading receipts', 'expenses'],
    ['invite-your-team', 'Invite your team and set roles', 'team'],
    ['api-keys', 'Using API keys', 'developers'],
    ['import-export', 'Import and export invoices (CSV/XML)', 'data'],
    ['coupons-credits', 'Coupons and account credit', 'billing'],
  ];
  await createManyBatched(
    prisma.helpArticle,
    helpArticles.map(([slug, title, category]) => ({
      id: randomUUID(),
      slug,
      title,
      category,
      body: faker.lorem.paragraphs(3),
    }))
  );
  console.log(`seed: created ${helpArticles.length} help articles`);

  // ---- MongoDB: notifications + activity logs ----
  const mongo = new MongoClient(mongoUrl);
  await mongo.connect();
  const db = mongo.db();
  await db.collection('notifications').deleteMany({});
  await db.collection('activity_logs').deleteMany({});

  const notifications = [];
  const activity = [];
  const notifUsers = allUsers.slice(0, 120);
  for (const u of notifUsers) {
    const n = randInt(1, 4);
    for (let i = 0; i < n; i++) {
      notifications.push({
        userId: u.id,
        orgId: u.orgId,
        type: pick(['invoice.paid', 'expense.approved', 'comment.added', 'invite.accepted']),
        title: faker.lorem.words(4),
        body: faker.lorem.sentence(),
        read: faker.datatype.boolean(),
        createdAt: faker.date.recent({ days: 30 }),
      });
    }
  }
  for (let i = 0; i < 400; i++) {
    const u = pick(allUsers);
    activity.push({
      orgId: u.orgId,
      userId: u.id,
      action: pick(['login', 'invoice.create', 'invoice.send', 'expense.submit', 'settings.update']),
      ip: faker.internet.ipv4(),
      createdAt: faker.date.recent({ days: 60 }),
    });
  }
  await db.collection('notifications').insertMany(notifications);
  await db.collection('activity_logs').insertMany(activity);
  await mongo.close();
  console.log(`seed: created ${notifications.length} notifications, ${activity.length} activity logs (Mongo)`);

  console.log('seed: done');
}

main()
  .then(() => prisma.$disconnect())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('seed failed:', err);
    process.exit(1);
  });
