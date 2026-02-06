import { NextRequest, NextResponse } from 'next/server';

/**
 * Webhook endpoint for Farcaster & Base App Mini App events
 *
 * Supports both Farcaster and Base app (Base app FID: 309857)
 * Per Base docs: https://docs.base.org/mini-apps/core-concepts/notifications
 *
 * NOTE: Currently using Neynar's managed service for webhooks.
 * The webhook URL in farcaster.json points to Neynar's endpoint:
 * https://api.neynar.com/f/app/e277ca87-a125-4753-9a7e-31ca228e6491/event
 *
 * Neynar handles notification token management automatically.
 * To send notifications, use Neynar's API: client.publishFrameNotifications()
 *
 * If you need full control, uncomment the verification code below and point
 * webhookUrl in farcaster.json to this endpoint instead.
 *
 * IMPORTANT: Base app waits for webhook response (max 10 seconds), Farcaster doesn't.
 * Make sure webhook responds quickly for Base app compatibility.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('[MiniApp Webhook] Received event:', body.event);

    // TODO: If using direct webhook (not Neynar), uncomment below:
    // import { parseWebhookEvent, verifyAppKeyWithNeynar } from '@farcaster/miniapp-node';
    //
    // const data = await parseWebhookEvent(body, verifyAppKeyWithNeynar);
    // const { fid, appFid, event } = data;
    //
    // // Base app FID is 309857 (per Base docs)
    // const isBaseApp = appFid === 309857;
    // const isFarcaster = appFid !== 309857;
    //
    // // Use both fid and appFid to identify unique user-client combinations
    // switch (event.event) {
    //   case 'miniapp_added':
    //     if (event.notificationDetails) {
    //       // Save notification token for this user-client combination
    //       await saveNotificationToken(fid, appFid, event.notificationDetails);
    //     }
    //     break;
    //   case 'notifications_enabled':
    //     await saveNotificationToken(fid, appFid, event.notificationDetails);
    //     break;
    //   case 'miniapp_removed':
    //   case 'notifications_disabled':
    //     await deleteNotificationToken(fid, appFid);
    //     break;
    // }

    // Currently using Neynar managed service
    // Return success quickly (Base app requires response within 10 seconds)
    return NextResponse.json({ success: true, note: 'Using Neynar managed service' });
  } catch (error: any) {
    console.error('[MiniApp Webhook] Error:', error);
    // Always return 200 to prevent retries (Base app will retry on error)
    return NextResponse.json({ success: false, error: error.message }, { status: 200 });
  }
}
