export const typeDefs = `#graphql
  type Query {
    ping: String!
    apiVersion: String!
  }
`;

export const resolvers = {
  Query: {
    ping: () => 'pong',
    apiVersion: () => 'v1',
  },
};
