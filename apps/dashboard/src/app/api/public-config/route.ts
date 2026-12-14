export const runtime="edge";
export async function GET(){
 return Response.json({posthogKey:process.env.POSTHOG_PUBLIC_KEY??"",posthogHost:process.env.POSTHOG_HOST??"https://us.i.posthog.com",sentryDsn:process.env.SENTRY_PUBLIC_DSN??""},{headers:{"cache-control":"no-store, max-age=0"}});
}
