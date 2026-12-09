import {
  isDesktopWebPush,
  sendCalendarPush,
  type PushDevice,
} from "../_shared/calendar-push.ts";
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const allowedOrigins = new Set([
  "https://nuestrocalendario21.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

function cors(origin: string | null) {
  const selected =
    origin &&
    (allowedOrigins.has(origin) ||
      /^https:\/\/nuestrocalendario21-[a-z0-9-]+-nickolasmorales82-3635s-projects\.vercel\.app$/.test(
        origin,
      ))
      ? origin
      : "https://nuestrocalendario21.vercel.app";
  return {
    "Access-Control-Allow-Origin": selected,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
    "Content-Type": "application/json",
  };
}

function reply(origin: string | null, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors(origin) });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST")
    return reply(origin, { error: "Método no permitido" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer "))
      return reply(origin, { error: "Sesión requerida" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKeys = JSON.parse(
      Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}",
    );
    const anonKey =
      Deno.env.get("SUPABASE_ANON_KEY") || publishableKeys.default;
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || secretKeys.default;
    const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
    const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
    const vapidSubject =
      Deno.env.get("VAPID_SUBJECT") || "mailto:nickolasmorales82@gmail.com";

    if (!supabaseUrl || !anonKey || !serviceKey)
      return reply(
        origin,
        { error: "Falta configuración interna de Supabase" },
        500,
      );
    if (!vapidPublic || !vapidPrivate)
      return reply(
        origin,
        {
          error: "El servidor push aún no tiene configuradas las claves VAPID",
        },
        503,
      );

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } =
      await userClient.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user)
      return reply(origin, { error: "Sesión inválida" }, 401);

    const body = await req.json();
    const coupleId = String(body.couple_id || "");
    const recipientId = String(body.recipient_user_id || "");
    const isTest = body.test === true;
    let title = String(body.title || "Nuestro Calendario #21").slice(0, 120);
    let message = String(body.body || "Tienes una novedad de pareja. ❤️").slice(
      0,
      240,
    );
    let tab = String(body.target_tab || "notifications");
    const allowedTabs = new Set([
      "chat",
      "home",
      "vinculo",
      "aventuras",
      "fe",
      "futuro",
      "calendar",
      "story",
      "memories",
      "letters",
      "dreams",
      "challenges",
      "ideas",
      "dates",
      "goals",
      "budget",
      "question",
      "places",
      "achievements",
      "private",
      "settings",
      "notifications",
    ]);
    if (!coupleId || !recipientId)
      return reply(origin, { error: "Falta la pareja o el destinatario" }, 400);
    if (!allowedTabs.has(tab))
      return reply(origin, { error: "Destino no válido" }, 400);
    if (isTest && recipientId !== user.id)
      return reply(
        origin,
        {
          error:
            "La prueba push solo puede enviarse al dispositivo del usuario que la solicita",
        },
        403,
      );
    if (!isTest && recipientId === user.id)
      return reply(
        origin,
        { error: "El destinatario debe ser tu pareja" },
        400,
      );

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: actorMember, error: actorError } = await admin
      .from("couple_members")
      .select("user_id")
      .eq("couple_id", coupleId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (actorError || !actorMember)
      return reply(origin, { error: "No perteneces a este espacio" }, 403);

    const { data: recipientMember, error: recipientError } = await admin
      .from("couple_members")
      .select("user_id")
      .eq("couple_id", coupleId)
      .eq("user_id", recipientId)
      .maybeSingle();
    if (recipientError || !recipientMember)
      return reply(
        origin,
        { error: "El destinatario no pertenece a este espacio" },
        403,
      );

    let notificationEventId = "";
    let targetId = "";
    let targetDate = "";
    if (!isTest) {
      let query = admin
        .from("notifications")
        .select("id,title,body,target_tab,target_id,target_date")
        .eq("couple_id", coupleId)
        .eq("actor_user_id", user.id)
        .eq("recipient_user_id", recipientId)
        .gte("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString());
      query = body.notification_id
        ? query.eq("id", String(body.notification_id))
        : query.eq("title", title);
      const { data: event, error: eventError } = await query
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (eventError || !event)
        return reply(
          origin,
          { error: "No existe una notificación reciente autorizada" },
          403,
        );
      notificationEventId = event.id;
      title = event.title;
      message = event.body || "Tienes una novedad de pareja.";
      tab = allowedTabs.has(event.target_tab)
        ? event.target_tab
        : "notifications";
      targetId = event.target_id || "";
      targetDate = tab === "calendar" ? event.target_date || "" : "";
    }

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
    const { data: subscriptions, error: subscriptionError } = await admin
      .from("push_subscriptions")
      .select("endpoint,p256dh,auth,user_agent")
      .eq("couple_id", coupleId)
      .eq("user_id", recipientId);
    if (subscriptionError)
      return reply(
        origin,
        { error: "No se pudieron consultar las suscripciones" },
        500,
      );
    const { data: androidDevices, error: androidError } = await admin
      .from("android_push_devices")
      .select("token")
      .gt("expires_at", new Date().toISOString())
      .eq("couple_id", coupleId)
      .eq("user_id", recipientId);
    if (androidError)
      return reply(
        origin,
        { error: "No se pudieron consultar los dispositivos Android" },
        500,
      );
    const devices: PushDevice[] = [
      ...subscriptions.filter(isDesktopWebPush),
      ...androidDevices,
    ];
    if (!devices.length)
      return reply(origin, {
        ok: true,
        sent: 0,
        message:
          "El destinatario aún no activó las notificaciones en ningún dispositivo.",
      });

    const payload = JSON.stringify({
      title,
      body: message,
      url:
        "/?tab=" +
        encodeURIComponent(tab) +
        (targetId ? "&item=" + encodeURIComponent(targetId) : "") +
        (targetDate ? "&date=" + encodeURIComponent(targetDate) : ""),
      // Etiqueta única para evitar que eventos del mismo tipo reemplacen avisos sin alertar.
      tag: "nc21-" + (notificationEventId || crypto.randomUUID()),
    });
    let sent = 0;
    let failed = 0;
    let expired = 0;
    for (const sub of devices) {
      try {
        await sendCalendarPush(sub, payload);
        sent++;
      } catch (error) {
        failed++;
        const statusCode = Number(
          (error as { statusCode?: number })?.statusCode || 0,
        );
        if (statusCode === 404 || statusCode === 410) {
          expired++;
          const { error: deleteError } =
            "endpoint" in sub
              ? await admin
                  .from("push_subscriptions")
                  .delete()
                  .eq("endpoint", sub.endpoint)
                  .eq("user_id", recipientId)
              : await admin
                  .from("android_push_devices")
                  .delete()
                  .eq("token", sub.token)
                  .eq("user_id", recipientId);
          if (deleteError)
            console.error(
              "No se pudo eliminar la suscripción push vencida:",
              deleteError.message,
            );
        }
        console.error("Push send failed:", statusCode || "unknown");
      }
    }
    if (sent === 0 && expired > 0) {
      // Devolvemos 200 con una instrucción explícita para que el cliente pueda renovar
      // su suscripción local; de lo contrario, Functions.invoke solo expone un error HTTP.
      return reply(origin, {
        ok: false,
        sent,
        failed,
        expired,
        renew_subscription: true,
        message:
          "La suscripción push anterior venció. El dispositivo debe registrarse de nuevo.",
      });
    }
    return reply(
      origin,
      {
        ok: sent > 0,
        sent,
        failed,
        expired,
        message: sent
          ? "Notificación push aceptada por el servicio de entrega"
          : "No se entregó ninguna notificación push. Comprueba que el destinatario tenga una suscripción activa.",
      },
      sent ? 200 : 502,
    );
  } catch (error) {
    console.error("send-push-notification failed:", error);
    return reply(
      origin,
      { error: "Error interno al enviar la notificación push" },
      500,
    );
  }
});
