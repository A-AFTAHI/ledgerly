import { prisma } from '../lib/prisma';

export const typeDefs = `#graphql
  type Organization {
    id: ID!
    name: String!
    slug: String!
    plan: String!
  }

  type User {
    id: ID!
    name: String!
    email: String!
    role: String!
    organization: Organization
  }

  type InvoiceSummary {
    id: ID!
    number: String!
    status: String!
    total: String!
    currency: String!
    dueDate: String!
  }

  type DashboardStats {
    invoiceCount: Int!
    customerCount: Int!
    outstandingTotal: String!
    paidTotal: String!
    pendingExpenses: Int!
  }

  type Query {
    me: User
    dashboard: DashboardStats!
    recentInvoices(limit: Int): [InvoiceSummary!]!
    organizations: [Organization!]!
  }
`;

interface SessionCtx {
  userId: string;
  orgId: string;
  role: string;
  pending2fa?: boolean;
}
interface Ctx {
  session: SessionCtx | null;
}

function requireSession(ctx: Ctx): SessionCtx {
  if (!ctx.session || ctx.session.pending2fa) {
    throw new Error('Unauthorized');
  }
  return ctx.session;
}

export const resolvers = {
  Query: {
    me: async (_p: unknown, _a: unknown, ctx: Ctx) => {
      const s = requireSession(ctx);
      const user = await prisma.user.findUnique({
        where: { id: s.userId },
        include: { organization: true },
      });
      if (!user) return null;
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          slug: user.organization.slug,
          plan: user.organization.plan,
        },
      };
    },

    dashboard: async (_p: unknown, _a: unknown, ctx: Ctx) => {
      const s = requireSession(ctx);
      const orgId = s.orgId;
      const [invoiceCount, customerCount, pendingExpenses, invoices] = await Promise.all([
        prisma.invoice.count({ where: { orgId } }),
        prisma.customer.count({ where: { orgId } }),
        prisma.expense.count({ where: { orgId, status: 'pending' } }),
        prisma.invoice.findMany({ where: { orgId }, select: { status: true, total: true } }),
      ]);
      let outstanding = 0;
      let paid = 0;
      for (const inv of invoices) {
        const t = Number(inv.total);
        if (inv.status === 'paid') paid += t;
        else if (inv.status === 'sent' || inv.status === 'overdue') outstanding += t;
      }
      return {
        invoiceCount,
        customerCount,
        pendingExpenses,
        outstandingTotal: outstanding.toFixed(2),
        paidTotal: paid.toFixed(2),
      };
    },

    organizations: async (_p: unknown, _a: unknown, ctx: Ctx) => {
      requireSession(ctx);
      return prisma.organization.findMany({
        select: { id: true, name: true, slug: true, plan: true },
        orderBy: { createdAt: 'asc' },
      });
    },

    recentInvoices: async (_p: unknown, args: { limit?: number }, ctx: Ctx) => {
      const s = requireSession(ctx);
      const take = Math.min(args.limit || 5, 50);
      const items = await prisma.invoice.findMany({
        where: { orgId: s.orgId },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, number: true, status: true, total: true, currency: true, dueDate: true },
      });
      return items.map((i) => ({
        id: i.id,
        number: i.number,
        status: i.status,
        total: i.total.toString(),
        currency: i.currency,
        dueDate: i.dueDate.toISOString(),
      }));
    },
  },
};
