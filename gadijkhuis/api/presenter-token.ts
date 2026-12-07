import { presenterToken, respond } from '../src/server/token-handlers';

export default { fetch: (request: Request) => respond(request, presenterToken) };
