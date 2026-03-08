/**
 * GraphQL HTTP handler - graphql-http compatible
 */

import { createHandler } from 'graphql-http/lib/use/express';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { typeDefs } from './schema.js';
import { resolvers } from './resolvers.js';

const schema = makeExecutableSchema({ typeDefs, resolvers });

export const graphqlHandler = createHandler({ schema });
