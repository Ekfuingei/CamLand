/**
 * CamLand GraphQL schema
 * Serves same data as REST API for flexible querying
 */

export const typeDefs = `#graphql
  type Parcel {
    id: ID!
    parcelId: String!
    ownerId: String!
    areaSqm: Float!
    titleType: String!
    status: String!
    trustGrade: String!
    region: String!
    division: String!
    landUse: String!
    owner: User
  }

  type User {
    id: ID!
    nationalId: String!
    email: String!
    firstName: String!
    lastName: String!
    role: String!
  }

  type Transaction {
    id: ID!
    type: String!
    status: String!
    amountFcfa: Float
    parcel: Parcel
    initiator: User
  }

  type Query {
    parcel(id: String!): Parcel
    parcels(limit: Int, region: String): [Parcel!]!
    transaction(id: String!): Transaction
    transactions(parcelId: String, status: String, limit: Int): [Transaction!]!
  }
`;
