/**
 * GraphQL resolvers - delegates to Prisma
 */

import { prisma } from '@camland/database';

export const resolvers = {
  Query: {
    parcel: async (_: unknown, { id }: { id: string }) => {
      return prisma.parcel.findFirst({
        where: { OR: [{ id }, { parcelId: id }] },
        include: { owner: true },
      });
    },
    parcels: async (_: unknown, { limit = 50, region }: { limit?: number; region?: string }) => {
      return prisma.parcel.findMany({
        take: limit,
        where: region ? { region } : undefined,
        include: { owner: true },
      });
    },
    transaction: async (_: unknown, { id }: { id: string }) => {
      return prisma.transaction.findUnique({
        where: { id },
        include: { parcel: true, initiator: true },
      });
    },
    transactions: async (
      _: unknown,
      { parcelId, status, limit = 50 }: { parcelId?: string; status?: string; limit?: number }
    ) => {
      return prisma.transaction.findMany({
        take: limit,
        where: {
          ...(parcelId && { parcelId }),
          ...(status && { status }),
        },
        include: { parcel: true, initiator: true },
      });
    },
  },
  Parcel: {
    owner: (parent: { owner?: unknown }) => parent.owner,
  },
};
