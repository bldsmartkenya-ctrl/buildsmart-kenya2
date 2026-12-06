import { jsonResponse, type CfPagesContext } from '../_shared';
import { getEdgeOwnerSource } from './_auth';

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  const status = await getEdgeOwnerSource(context.env);
  return jsonResponse({
    configured: status.configured,
    source: status.source,
  });
}
