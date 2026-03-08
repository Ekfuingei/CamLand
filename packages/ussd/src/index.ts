/**
 * CamLand USSD Gateway
 * MTN/Orange USSD integration - production adapter
 */

export {
  parseUssdRequest,
  formatUssdResponse,
  sendUssdPush,
  type UssdSession,
  type UssdResponse,
  type UssdProvider,
} from './gateway.js';

/** Gateway config for MTN/Orange production */
export interface UssdGatewayConfig {
  mtn: { apiUrl: string; subscriptionKey?: string };
  orange: { apiUrl: string };
}
