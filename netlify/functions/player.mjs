const corsHeaders = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

export default async (req) => {
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Método no permitido." }), {
      status: 405, headers: corsHeaders
    });
  }

  const url = new URL(req.url);
  const uid = (url.searchParams.get("uid") || "").trim();
  if (!/^\d{5,15}$/.test(uid)) {
    return new Response(JSON.stringify({ error: "UID inválido. Usa entre 5 y 15 dígitos." }), {
      status: 400, headers: corsHeaders
    });
  }

  const apiKey = Netlify.env.get("FFC_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({
      error: "La consulta todavía no está configurada. Falta FFC_API_KEY en Netlify."
    }), { status: 503, headers: corsHeaders });
  }

  try {
    const apiUrl = new URL("https://developers.freefirecommunity.com/api/v1/info");
    apiUrl.searchParams.set("region", Netlify.env.get("FF_REGION") || "br");
    apiUrl.searchParams.set("uid", uid);

    const upstream = await fetch(apiUrl, {
      headers: {
        "x-api-key": apiKey,
        "User-Agent": "xLW-STORE/1.0"
      },
      signal: AbortSignal.timeout(12000)
    });
    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      return new Response(JSON.stringify({
        error: data.message || data.error || "El proveedor no pudo consultar ese UID.",
        providerStatus: upstream.status
      }), { status: upstream.status === 429 ? 429 : 502, headers: corsHeaders });
    }

    const basic = data.basicInfo || data.data?.basicInfo || data.data || {};
    const nickname = basic.nickname || basic.name;
    if (!nickname) {
      return new Response(JSON.stringify({
        error: "No se encontró el apodo en la respuesta. Verifica UID y región."
      }), { status: 404, headers: corsHeaders });
    }

    return new Response(JSON.stringify({
      uid: basic.accountId || uid,
      nickname,
      level: basic.level ?? null,
      region: basic.region || "No informada"
    }), { status: 200, headers: corsHeaders });
  } catch (error) {
    return new Response(JSON.stringify({
      error: "No se pudo conectar con el servicio de consulta."
    }), { status: 502, headers: corsHeaders });
  }
};

export const config = { path: "/.netlify/functions/player" };
